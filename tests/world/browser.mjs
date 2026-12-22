import { chromium } from "playwright";
import { preview, createServer } from "vite";
import assert from "node:assert/strict";
const dev = process.argv.includes("--dev");
const vite = await createServer({
  server: { host: "127.0.0.1", hmr: false, port: 5197 },
});
if (dev) await vite.listen();
const { createHouse } = await vite.ssrLoadModule("/src/world/house.ts");
const h = createHouse();
const server = dev
  ? vite
  : await preview({ preview: { host: "127.0.0.1", port: 4183 } });
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(String(e));
    console.error(e);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  const assets = new Set();
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
    if (r.url().endsWith(".wav")) assets.add(r.url());
  });
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(server.resolvedUrls.local[0])) return route.continue();
    errors.push(url);
    return route.abort();
  });
  await page.addInitScript(() => {
    const freeze = Object.freeze;
    Object.freeze = (obj) => {
      if (obj?.phase && obj?.run?.player) window.latest = obj;
      return freeze(obj);
    };
    window.sources = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.sources++;
      return start.apply(this, args);
    };
    let now = 500,
      queue = [];
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    window.actorCount = 0;
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...rest) {
      if (image.width === 48 && image.height === 56) window.actorCount++;
      return draw.call(this, image, ...rest);
    };
    performance.now = () => now;
    window.requestAnimationFrame = (fn) => queue.push(fn);
    window.framesFor = (n, ms = 1000 / 60) => {
      for (let i = 0; i < n; i++) {
        now += ms;
        window.actorCount = 0;
        let work = queue;
        queue = [];
        for (const fn of work) fn(now);
      }
    };
    const listeners = new Set();
    for (const type of ["add", "remove"]) {
      const method = type + "EventListener",
        original = window[method];
      window[method] = function (k, f, ...args) {
        if (k === "keydown") listeners[type === "add" ? "add" : "delete"](f);
        return original.call(this, k, f, ...args);
      };
    }
    window.counts = () => [
      listeners.size,
      queue.length,
      document.querySelectorAll("canvas").length,
      window.actorCount,
    ];
  });

  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector(".pd-menu-item", { state: "attached" });
  const frames = (n) => page.evaluate((n) => window.framesFor(n), n);
  const state = () =>
    page.evaluate(() => ({
      v: window.latest,
      seed: window.latest?.run.seed,
      ticks: (300 - window.latest?.left) * 60,
    }));
  const press = async (key) => {
    await page.keyboard.press(key);
    await frames(2);
  };
  const click = async (name) => {
    await page.getByRole("button", { name }).evaluate((b) => b.click());
    await frames(2);
  };

  async function start(level) {
    await page.locator('[data-chapter="' + level + '"]').evaluate((b) => {
      if (b.disabled) throw Error("locked");
      b.click();
    });
    await press("Enter");
    await press("Enter");
    await frames(12);
    assert.ok((await state()).v.run);
  }
  async function shot(name, all = false) {
    if (process.env.FAST) return;
    for (const [width, height] of all
      ? [
          [390, 844],
          [768, 1024],
          [1024, 600],
          [1920, 1080],
          [1366, 768],
          [1280, 720],
        ]
      : [[1280, 720]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(320);
      if (all) await frames(1);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await page.screenshot({
        animations: "disabled",
        path: "test-results/integrated-" + name + "-" + width + ".png",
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

  const use = async (x, y, id) => {
    await go(x, y);
    await press("e");
    const { v } = await state();
    if (id) assert.ok(v.items.includes(id), JSON.stringify(v));
    return v;
  };
  const gate = async (x, route) => {
    await go(x, 16);
    if (route === "main") {
      await press("e");
      assert.match((await state()).v.prompt, /loud/);
      await frames(185);
    }
    await press("e");
    const { v } = await state();
    console.log(
      v.run.outcome ?? [
        v.prompt,
        v.actors.filter((a) => a.area === "compound"),
      ],
    );
    assert.equal(v.run.outcome?.route, route);
    await shot(route);
  };
  await frames(10);
  await shot("title");
  await press("Enter");
  await shot("chapters", true);
  await press("Enter");
  await shot("intro");
  await press("Enter");
  await frames(12);
  await use(6, 1, "college_id");
  await travel("stairs.main.down");
  await travel("door.front.out");
  await gate(28, "home");
  await click(/chapters/i);
  await start("weekend");
  await shot("first", true);
  await travel("stairs.roof.up", false, true);
  await go(15, 6);
  await shot("terrace");
  await travel("stairs.external.down", true);
  await travel("stairs.roof.down");
  await press("Escape");
  await click(/restart run/i);
  await travel("stairs.main.down");
  await travel("door.front.out");
  await use(6, 16);
  assert.match((await state()).v.prompt, /ticket/i);
  await shot("denied");
  const retry = async () => {
    await press("Escape");
    await click(/restart run/i);
  };
  await retry();
  const ids = new Set(),
    times = [];
  for (let i = 0; i < 10; i++) {
    const t = Date.now();
    await retry();
    times.push(Date.now() - t);
    const { v } = await state();
    ids.add(v.runId);
    assert.equal(v.run.seed, 42);
    assert.equal(v.run.area, "first");
    assert.equal(v.run.household, 0);
    assert.deepEqual(v.items, ["college_id", "biscuits"]);
    assert.deepEqual(
      await page.evaluate(() => window.counts().slice(0, 3)),
      [3, 1, 1],
    );
  }
  assert.equal(ids.size, 10);
  console.log("warm retry ms", times);
  await go(3, 2);
  await page.keyboard.down("a");
  await frames(40);
  await page.keyboard.up("a");
  assert.ok((await state()).v.run.player.x >= 2.5);
  await retry();
  await use(14, 3, "key");
  await travel("stairs.roof.up");
  await travel("stairs.external.down");
  await travel("stairs.external.up");
  await retry();
  await travel("stairs.service.down");
  await travel("stairs.service.up");
  await retry();
  await travel("stairs.main.down");
  await travel("stairs.main.up");
  await retry();
  await travel("stairs.main.down");
  await travel("garage.out");
  await travel("garage.in");
  await retry();
  await travel("stairs.main.down");
  await travel("door.front.out");
  await travel("door.front.in");
  await retry();
  await travel("stairs.service.down");
  await travel("door.back.out");
  await travel("door.back.in");
  await retry();
  await use(2, 5, "slippers");
  await use(14, 3, "key");
  await travel("stairs.service.down");
  await use(31, 4, "wallet");
  await travel("door.back.out");
  await shot("compound");
  await gate(28, "side");
  await press("r");
  await travel("stairs.service.down");
  await use(31, 4, "wallet");
  await go(12, 15);
  await shot("ground");
  await travel("door.front.out");
  await gate(6, "main");
  await press("r");
  await use(5, 3, "lunchbox");
  await travel("stairs.service.down");
  await use(31, 4, "wallet");
  await use(24, 2, "washed");
  for (let i = 0; i < 8; i++) {
    const { v } = await state(),
      a = v.actors.find((a) => a.id === "amma");
    await go(Math.round(a.pos.x), Math.round(a.pos.y));
    await press("e");
    if ((await state()).v.phase === "choice") break;
  }
  await shot("dialogue");
  const q = await state();
  await frames(60);
  assert.ok((await state()).v.run.answerSeconds < q.v.run.answerSeconds);
  await press("1");
  assert.ok((await state()).v.permission);
  await use(13, 14, "shoes");
  await travel("door.front.out");
  await gate(6, "permission");
  await click(/new run/i);
  assert.notEqual((await state()).seed, 42);
  await use(8, 5);
  assert.ok((await state()).v.run.hidden);
  await shot("hidden");
  await page.keyboard.down("a");
  await frames(30);
  await page.keyboard.up("a");
  assert.equal(Math.round((await state()).v.run.player.x), 8);
  await press("e");
  await press("Escape");
  await shot("pause");
  await click(/chapters/i);
  await start("invasion");
  const next = async (level) => {
    await click(/chapters/i);
    await start(level);
  };
  const leave = async (level) => {
    await travel("door.front.out");
    await gate(6, level);
  };
  await use(2, 5, "slippers");
  await use(23, 5, "phone");
  await travel("stairs.main.down");
  await leave("invasion");
  await next("results");
  await use(2, 5, "slippers");
  await use(11, 1);
  await use(17, 6, "marksheet");
  await travel("stairs.main.down");
  await leave("results");
  await next("function");
  await use(2, 5, "slippers");
  await use(9, 16, "gift_bag");
  await travel("stairs.main.down");
  await go(12, 15);
  await shot("crowd");
  await use(9, 17);
  await leave("function");
  await next("midnight");
  await shot("night");
  await use(2, 5, "slippers");
  await travel("stairs.main.down");
  await use(18, 13, "keys");
  await leave("midnight");
  await next("wedding");
  await use(16, 3, "invitation");
  await shot("venue");
  await use(26, 17);
  assert.equal((await state()).v.run.outcome?.won, true);
  await shot("wedding");
  const save = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("pd_v2_progress_v1")),
  );
  assert.equal(save.completedChapters.length, 7);
  assert.equal(save.recordedWinRunIds.length, 9);
  await next("weekend");
  await use(8, 5);
  for (let i = 0; i < 20 && (await state()).v.phase !== "result"; i++)
    await page.evaluate(() => window.framesFor(950, 50));
  assert.equal((await state()).v.ending, "Too Late");
  await shot("late");
  await press("r");
  await travel("stairs.main.down");
  await travel("door.front.out");
  await go(6, 15);
  await frames(1500);
  console.log("capture", (await state()).v.run.outcome);
  assert.equal((await state()).v.ending, "The Prisoner");
  await shot("caught");
  await press("r");
  await press("Escape");
  await click(/^MUTE$/);
  await click(/^OFF$/);
  await page.locator("#pd-slider-master-volume").focus();
  await press("ArrowLeft");
  await press("ArrowLeft");
  const prefs = await page.evaluate(
    () => JSON.parse(localStorage.getItem("pd_v2_progress_v1")).prefs,
  );
  assert.equal(prefs.muted, true);
  assert.equal(prefs.reducedMotion, true);
  assert.equal(prefs.masterVolume, 0.83);
  const live = await page.context().newPage();
  live.on("pageerror", (e) => errors.push(e.message));
  await live.goto(server.resolvedUrls.local[0]);
  assert.equal(
    await live.locator(".pd-root").getAttribute("data-reduced-motion"),
    "true",
  );
  await live.getByRole("button", { name: /play/i }).click();
  await live.locator('[data-chapter="wedding"]').click();
  await live.getByRole("button", { name: /continue to arjun/i }).click();
  await live.getByRole("button", { name: /enter venue/i }).click();
  await live.keyboard.down("d");
  const stats = await live.evaluate(async () => {
    const intervals = [];
    let start = await new Promise(requestAnimationFrame),
      last = start;
    for (let i = 0; i < 120; i++) {
      const now = await new Promise(requestAnimationFrame);
      intervals.push(now - last);
      last = now;
    }
    return {
      fps: 120000 / (last - start),
      p95: intervals.sort((a, b) => a - b)[113],
    };
  });
  console.log("wedding RAF", stats);
  await live.keyboard.up("d");
  await live.close();
  console.log(
    "WAV",
    assets.size,
    "sources",
    await page.evaluate(() => window.sources),
  );
  assert.equal(assets.size, 22);
  assert.ok(await page.evaluate(() => window.sources > 0));
  assert.deepEqual(errors, []);
  console.log("PASS",dev?"development":"production");
} catch (err) {
  console.error(
    await browser.contexts()[0].pages()[0].locator("#ui").innerText(),
  );
  throw err;
} finally {
  await browser?.close();
  if (!dev) server.httpServer.close();
  await vite.close();
}
