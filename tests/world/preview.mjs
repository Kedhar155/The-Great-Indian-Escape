import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", hmr: false, port: 5197 },
});
await server.listen();
let browser;
try {
  const { createHouse } = await server.ssrLoadModule("/src/world/house.ts");
  const h = createHouse();
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(String(e));
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.addInitScript(() => {
    let queue = [],
      now = 500;
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (image.width === 48 && image.height === 56) window.figures++;
      return draw.call(this, image, ...args);
    };
    performance.now = () => now;
    window.requestAnimationFrame = (fn) => queue.push(fn);
    window.advance = (n) => {
      for (let i = 0; i < n; i++) {
        window.figures = 0;
        const work = queue;
        queue = [];
        now += 1000 / 60;
        for (const fn of work) fn(now);
      }
      return queue.length;
    };
  });
  const frames = (n) => page.evaluate((n) => window.advance(n), n);
  const state = () => page.evaluate(() => window.worldPreview);
  const press = async (k) => {
    await page.keyboard.press(k);
    await frames(2);
  };
  async function start(mode) {
    await page.goto(server.resolvedUrls.local[0] + "?world=" + mode);
    await page.waitForSelector(".pd-menu-item", {
      state: "attached",
      timeout: 10000,
    });
    await frames(8);
    await press("Enter");
    await press("Enter");
    await frames(18);
    assert.ok(await state());
  }
  async function shot(name, all = false) {
    for (const [width, height] of all
      ? [
          [390, 844],
          [1366, 768],
          [1280, 720],
        ]
      : [[1280, 720]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(320);
      await frames(22);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await page.screenshot({
        path: "test-results/v2-" + name + "-" + width + ".png",
      });
    }
  }
  async function go(x, y) {
    const a = (await state()).v.run.player,
      g = (a.area === "venue" ? createHouse(true) : h).floors[a.area];
    const queue = [[Math.round(a.x), Math.round(a.y), ""]],
      seen = new Set();
    for (const [i, j, path] of queue) {
      if (i === x && j === y) {
        await page.keyboard.down("Shift");
        for (const [run] of path.matchAll(/(.)\1*/g)) {
          await page.keyboard.down(run[0]);
          await frames(run.length * 12);
          await page.keyboard.up(run[0]);
        }
        await page.keyboard.up("Shift");
        const pos = (await state()).v.run.player;
        assert.ok(
          Math.hypot(pos.x - x, pos.y - y) < 0.12,
          JSON.stringify({ a, x, y, pos, path }),
        );
        return;
      }
      for (const [dx, dy, k] of [
        [1, 0, "d"],
        [-1, 0, "a"],
        [0, 1, "s"],
        [0, -1, "w"],
      ]) {
        const b = { x: i + dx, y: j + dy },
          id = b.x + "," + b.y;
        if (!seen.has(id) && g.stepOK({ x: i, y: j }, b)) {
          seen.add(id);
          queue.push([b.x, b.y, path + k]);
        }
      }
    }
    throw Error("missing path " + x + "," + y);
  }
  async function travel(id, deny = false, blur = false) {
    const l = h.links.find((l) => l.id === id);
    assert.equal((await state()).v.run.area, l.from.area);
    await go(l.from.x, l.from.y);
    await page.keyboard.down("e");
    await frames(2);
    if (blur) {
      await page.evaluate(() => dispatchEvent(new Event("blur")));
      const saved = await state();
      await frames(15);
      assert.deepEqual(await state(), saved);
      await press("Escape");
    }
    await frames(16);
    await page.keyboard.up("e");
    const { v, ticks } = await state();
    assert.equal(v.run.area, deny ? l.from.area : l.to.area);
    if (deny) assert.match(v.prompt, /Locked/);
    console.log(id, v.run.area, (ticks / 60).toFixed(2));
  }
  await start("weekend");
  await shot("first", true);
  await travel("stairs.roof.up", false, true);
  // Simulate a delayed P2 snapshot after travel. Only the local actor should appear.
  await frames(60);
  assert.equal(await page.evaluate(() => window.figures), 1);
  await page.evaluate(() => {
    const actor = window.worldPreview.v.actors.find((a) => a.id === "sibling");
    actor.area = "terrace";
    actor.pos = { x: 4, y: 12 };
    actor.state = "search";
  });
  await frames(2);
  assert.equal(await page.evaluate(() => window.figures), 2);
  await page.evaluate(() => {
    const actor = window.worldPreview.v.actors.find((a) => a.id === "sibling");
    actor.area = "first";
    actor.pos = { x: 24, y: 16 };
  });
  await go(15, 6);
  await shot("terrace", true);
  await travel("stairs.external.down", true);
  await travel("stairs.roof.down");
  await go(14, 3);
  await press("e");
  assert.ok((await state()).v.items.includes("key"));
  await travel("stairs.service.down");
  await go(31, 4);
  await press("e");
  assert.ok((await state()).v.items.includes("wallet"));
  await travel("stairs.service.up");
  await travel("stairs.main.down");
  await go(9, 12);
  await shot("ground", true);
  await go(12, 12);
  await press("e");
  const q = await state();
  assert.equal(q.v.phase, "choice");
  await page.keyboard.down("a");
  await frames(60);
  await page.keyboard.up("a");
  const later = await state();
  assert.deepEqual(later.v.run.player, q.v.run.player);
  assert.ok(later.v.run.answerSeconds < q.v.run.answerSeconds);
  await press("1");
  await travel("door.front.out");
  await shot("compound", true);
  await travel("door.front.in");
  await travel("garage.out");
  await travel("garage.in");
  await travel("door.back.out");
  await travel("door.back.in");
  await travel("stairs.main.up");
  await travel("stairs.roof.up");
  await travel("stairs.external.down");
  await travel("stairs.external.up");
  await travel("stairs.external.down");
  await go(28, 16);
  await shot("side");
  await press("e");
  assert.equal((await state()).v.phase, "result");
  await press("r");
  const ids = new Set();
  for (let i = 0; i < 10; i++) {
    const s = await state();
    ids.add(s.v.runId);
    assert.equal(s.seed, 42);
    assert.equal(s.v.run.area, "first");
    await press("Escape");
    await page
      .getByRole("button", { name: /restart run/i })
      .evaluate((b) => b.click());
    assert.equal(await frames(4), 1);
    assert.equal(await page.locator("canvas").count(), 1);
  }
  assert.equal(ids.size, 10);
  await travel("stairs.main.down");
  await travel("door.front.out");
  await go(6, 16);
  await shot("main");
  await press("e");
  await page
    .getByRole("button", { name: /new run/i })
    .evaluate((b) => b.click());
  await frames(3);
  assert.notEqual((await state()).seed, 42);
  await go(8, 5);
  await press("e");
  assert.equal((await state()).v.run.hidden, true);
  await page.keyboard.down("a");
  await frames(24);
  await page.keyboard.up("a");
  assert.ok(Math.abs((await state()).v.run.player.x - 8) < 0.12);
  await press("e");
  assert.equal((await state()).v.run.hidden, false);
  await go(3, 2);
  await page.keyboard.down("a");
  await frames(40);
  await page.keyboard.up("a");
  assert.ok((await state()).v.run.player.x >= 2.5);
  await start("midnight");
  await shot("night");
  await start("function");
  await travel("stairs.main.down");
  await go(12, 15);
  await shot("crowd");
  await start("wedding");
  await go(12, 4);
  await shot("venue");
  const elapsed = await page.evaluate(() => {
    const start = Date.now();
    window.advance(180);
    return Date.now() - start;
  });
  console.log("180 crowd frames, ms", elapsed);
  const live = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  live.on("pageerror", (e) => errors.push(String(e)));
  await live.goto(server.resolvedUrls.local[0] + "?world=function");
  await live.getByRole("button", { name: /play/i }).click();
  await live.getByRole("button", { name: /enter bedroom/i }).click();
  await live.waitForFunction(() => !!window.worldPreview);
  const metrics = await live.evaluate(async () => {
    const frames = [];
    for (let i = 0; i < 91; i++)
      frames.push(await new Promise(requestAnimationFrame));
    const times = frames
      .slice(1)
      .map((x, i) => x - frames[i])
      .sort((a, b) => a - b);
    return {
      fps: Math.round(90000 / (frames[90] - frames[0])),
      p95: Math.round(times[85]),
    };
  });
  console.log("Live opening RAF", metrics);
  await live.close();
  assert.deepEqual(errors, []);
  console.log("PASS development preview");
} finally {
  await browser?.close();
  await server.close();
}
