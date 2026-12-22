import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4183 } });
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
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
    const clone = window.structuredClone;
    window.structuredClone = (obj, ...args) => {
      const copy = clone(obj, ...args);
      if (copy?.phase && copy?.actors) window.latest = copy;
      return copy;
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
    window.framesFor = (n) => {
      for (let i = 0; i < n; i++) {
        now += 1000 / 60;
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
  await page.goto(server.resolvedUrls.local[0] + "?demo");
  const frames = (n) => page.evaluate((n) => window.framesFor(n), n);
  const hud = () => page.locator("#ui").innerText();
  const shot = async (name) => {
    await page.waitForTimeout(380);
    await page.screenshot({ path: "test-results/" + name + ".png" });
  };
  const press = async (key) => {
    await page.keyboard.press(key);
    await frames(2);
  };
  const walk = async (key, n) => {
    await page.keyboard.down(key);
    await frames(n);
    await page.keyboard.up(key);
    await frames(1);
  };

  await page.waitForSelector(".pd-menu-item", {
    state: "attached",
    timeout: 6000,
  });
  await frames(6);
  const check = async (re) =>
    assert.match(await hud(), new RegExp(re.source, "i"));
  const counts = () => page.evaluate(() => window.counts());
  const use = () => press("e");
  const state = () => page.evaluate(() => window.latest);
  const resize = async (width, height) => {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    await frames(8);
    assert.equal(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth > innerWidth || scrollY !== 0,
      ),
      false,
    );
  };
  const click = async (name) => {
    await page.getByRole("button", { name }).evaluate((b) => b.click());
    await frames(2);
  };
  await check(/Play/);
  await shot("menu");
  await resize(390, 844);
  await shot("menu-small");
  await resize(1280, 720);
  await press("ArrowDown");
  await press("Enter");
  await check(/Move along/);
  await press("Escape");
  await press("ArrowUp");
  await press("Enter");
  await check(/Enter Bedroom/);
  await shot("opening");
  await press("Enter");
  await check(/₹70/);
  await shot("bedroom");
  const base = await counts();
  console.log("baseline", base);
  assert.deepEqual(base.slice(1), [1, 1, 4]);
  await page.keyboard.down("a");
  await frames(2);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  const frozen = await state();
  await frames(180);
  await check(/Paused/);
  assert.deepEqual(await state(), frozen);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await click(/^mute$/i);
  await check(/unmute/);
  await click(/^unmute$/i);
  await shot("pause");
  await press("Escape");
  await frames(30);
  await page.keyboard.up("a");
  assert.equal((await state()).alerts.length, 0);
  await walk("d", 42);
  await check(/Take lunchbox/);
  await use();
  await walk("d", 120);
  await check(/Negotiate/);
  await frames(360);
  await page.keyboard.down("e");
  await frames(5);
  await check(/Counter/);
  await shot("choice");
  await resize(390, 844);
  await shot("choice-small");
  await resize(1280, 720);
  await press("1");
  await frames(130);
  await page.keyboard.up("e");
  await check(/₹40/);
  assert.equal((await state()).actors.length, 3);
  await frames(240);
  await check(/Chithi offered/);
  await shot("betrayal");
  await resize(1366, 768);
  await walk("s", 20);
  await walk("d", 100);
  await check(/mixer/);
  await use();
  await check(/Mixer on/);
  await walk("w", 20);
  await walk("d", 100);
  await check(/wash lunchbox/);
  await use();
  await use();
  assert.equal((await state()).trust, 60);
  await shot("kitchen");
  await walk("a", 20);
  await check(/Ask permission/);
  await use();
  await check(/Cricket at/);
  await press("1");
  await check(/permission granted/);
  await shot("permission");
  await walk("s", 200);
  await walk("d", 20);
  await check(/Leave home/);
  await shot("gate");
  await use();
  await check(/Responsible Child/);
  assert.doesNotMatch(await hud(), /plan cancelled/i);
  await page.waitForTimeout(1050);
  await check(/plan cancelled/);
  await shot("result");
  await resize(390, 844);
  await shot("result-small");
  await resize(1366, 768);
  const ids = new Set();
  for (let i = 0; i < 10; i++) {
    await press("r");
    await frames(3);
    const v = await state();
    ids.add(v.runId);
    assert.equal(v.cash, 70);
    assert.equal(v.trust, 40);
    assert.equal(v.peak, 0);
    assert.deepEqual(v.items, ["college_id", "biscuits"]);
    assert.deepEqual(await counts(), base);
    if (!i) {
      await walk("a", 20);
      await walk("s", 40);
      await use();
      await check(/Slippers equipped/);
      await walk("d", 40);
      await walk("s", 80);
      await walk("d", 40);
      await check(/Tumbler clatter/);
      await shot("hall");
      await walk("d", 120);
      await walk("s", 80);
      await walk("d", 180);
    } else {
      await page.keyboard.down("Shift");
      await walk("d", 12);
      await walk("s", 72);
      await walk("d", 96);
      await walk("s", 48);
      await walk("d", 108);
      await page.keyboard.up("Shift");
    }
    await check(/Leave home/);
    await use();
    await check(/Great Escape/);
  }
  assert.equal(ids.size, 10);
  await click(/New run/i);
  assert.ok(!ids.has((await state()).runId));
  for (const [w, h] of [
    [1920, 1080],
    [1024, 600],
    [768, 1024],
    [390, 844],
  ]) {
    await resize(w, h);
    await shot("screen-" + w);
  }
  await resize(1280, 720);
  await page.keyboard.down("Shift");
  await walk("ArrowUp", 75);
  await walk("ArrowRight", 65);
  await page.keyboard.up("Shift");
  await walk("ArrowDown", 60);
  await check(/Take lunchbox/);
  await press("Escape");
  await click(/restart run/i);
  await walk("d", 160);
  await walk("s", 20);
  await walk("d", 100);
  await walk("s", 20);
  await walk("d", 80);
  await walk("s", 160);
  await walk("d", 20);
  await use();
  await check(/The Ghost/);
  await press("r");
  await walk("d", 20);
  await walk("s", 120);
  await walk("d", 120);
  await page.keyboard.down("Shift");
  for (let i = 0; i < 130 && (await state()).phase === "playing"; i++)
    await walk(i % 2 ? "a" : "d", 12);
  await page.keyboard.up("Shift");
  await check(/The Prisoner/);
  await shot("caught");
  await press("r");
  for (let i = 0; i < 18; i++) await frames(600);
  await check(/Too Late/);
  await shot("timeout");
  assert.equal(assets.size, 17);
  assert.ok(await page.evaluate(() => window.sources > 5));
  // Real browser clock and native clicks, no test hooks in the game.
  const live = await browser.newPage({
    viewport: { width: 1024, height: 600 },
  });
  live.setDefaultTimeout(8000);
  live.on("pageerror", (e) => errors.push(String(e)));
  live.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await live.goto(server.resolvedUrls.local[0]);
  await live.getByRole("button", { name: /play/i }).click();
  await live.getByRole("button", { name: /enter bedroom/i }).click();
  await live.keyboard.down("c");
  await live.keyboard.down("d");
  await live.getByText("Take lunchbox").waitFor();
  await live.keyboard.up("d");
  await live.keyboard.up("c");
  await live.keyboard.press("e");
  await live.getByText(/Lunchbox packed/i).waitFor();
  await live.keyboard.press("Escape");
  const slider = live.getByRole("slider").first();
  await slider.focus();
  const value = Number(await slider.inputValue());
  await live.keyboard.press("ArrowLeft");
  assert.equal(Number(await slider.inputValue()), value - 1);
  await live.keyboard.press("Escape");
  await live.getByText("PAUSED", { exact: true }).waitFor({ state: "hidden" });
  await live.keyboard.press("F7");
  await live.keyboard.press("F8");
  assert.doesNotMatch(
    await live.locator("#ui").innerText(),
    /prisoner|clatter/i,
  );
  await live.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS production, 10 retries, new run, both routes, betrayal, permission, ghost, escape, prisoner, timeout, audio, resize",
    base,
  );
} finally {
  await browser?.close();
  server.httpServer.close();
}
