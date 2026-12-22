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
    if (msg.type() === "error") console.error(msg.text());
  });
  await page.addInitScript(() => {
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
    await frames(15);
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

  await page.waitForTimeout(550);
  await frames(6);
  const check = async (re) => assert.match(await hud(), re);
  const counts = () => page.evaluate(() => window.counts());
  const use = () => press("e");
  await check(/Play/);
  await shot("menu");
  await press("Enter");
  await shot("bedroom");
  const base = await counts();
  assert.deepEqual(base, [2, 1, 1, 4]);
  await page.keyboard.down("a");
  await frames(2);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await frames(180);
  await check(/Paused/);
  await page.keyboard.up("a");
  await press("Escape");
  await frames(15);
  await check(/3:00/);
  await walk("d", 42);
  await check(/Take lunchbox/);
  await use();
  await walk("d", 120);
  await check(/Negotiate/);
  await page.keyboard.down("e");
  await frames(5);
  await check(/Counter/);
  await shot("choice");
  await press("1");
  await frames(125);
  await page.keyboard.up("e");
  await check(/₹40/);
  await check(/Chithi offered/);
  await walk("s", 20);
  await walk("d", 80);
  await walk("d", 26);
  await check(/mixer/);
  await use();
  await walk("w", 40);
  await walk("d", 75);
  await check(/Wash lunchbox/);
  await use();
  await use();
  await check(/Trust 60/);
  await shot("kitchen");
  await walk("a", 40);
  await walk("s", 40);
  await check(/Ask permission/);
  await use();
  await press("1");
  await check(/Permission granted/);
  await walk("d", 40);
  await walk("s", 180);
  await walk("d", 20);
  await shot("gate");
  await check(/Leave home/);
  await use();
  await check(/Responsible Child/);
  await shot("result");
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForTimeout(250);
  for (let i = 0; i < 10; i++) {
    await press("r");
    await check(/Trust 40/);
    assert.deepEqual(await counts(), base);
    if (i === 0) {
      await walk("a", 20);
      await walk("s", 40);
      await use();
      await check(/Slippers on/);
      await walk("d", 40);
      await walk("s", 80);
      await walk("d", 40);
      await check(/CLANG/);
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
  await page
    .getByRole("button", { name: "New run" })
    .evaluate((b) => b.click());
  await frames(5);
  await check(/Trust 40/);
  assert.deepEqual(await counts(), base);
  // Running north reaches the back wall. The desk at x5 must stop motion east.
  await page.keyboard.down("Shift");
  await walk("ArrowUp", 75);
  await walk("ArrowRight", 65);
  await page.keyboard.up("Shift");
  await walk("ArrowDown", 60);
  await check(/Take lunchbox/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  await shot("small");
  assert.deepEqual(errors, []);
  console.log(
    "PASS • both exits, choices, focus, 10 retries, new run • keydown listeners / RAF callbacks / canvas / characters",
    base,
  );
} finally {
  await browser?.close();
  server.httpServer.close();
}
