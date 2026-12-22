import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import { preview } from "vite";

fs.mkdirSync("test-results", { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 4188 } });
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  // Deterministic 60Hz RAF stepping (matching P1's proven pathing precision)
  await page.addInitScript(() => {
    let now = 500;
    let queue = [];
    performance.now = () => now;
    window.requestAnimationFrame = (fn) => queue.push(fn);
    window.framesFor = (n) => {
      for (let i = 0; i < n; i++) {
        now += 1000 / 60;
        const work = queue;
        queue = [];
        for (const fn of work) fn(now);
      }
    };
  });

  const frames = (n) => page.evaluate((count) => window.framesFor(count), n);
  const uiText = () => page.locator("#ui").innerText();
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
  const checkNoOverflow = async (label) => {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    assert.equal(overflow, false, `Horizontal overflow detected at ${label}`);
  };

  // 1. Title screen + keyboard ArrowDown/Enter -> Controls modal check (1280x720)
  await page.goto(server.resolvedUrls.local[0] + "?demo");
  await page.waitForTimeout(550);
  await frames(8);
  assert.match(await uiText(), /PLAY/i);
  await checkNoOverflow("title-1280x720");
  await page.screenshot({ path: "test-results/gen5-01-title.png" });

  await press("ArrowDown");
  await press("Enter");
  assert.match(await uiText(), /CONTROLS/i);
  assert.match(await uiText(), /Move across the apartment/i);
  await press("Escape");

  // 2. Opening Arjun phone sequence -> Enter Bedroom
  await page.getByRole("button", { name: /Play/i }).click();
  await frames(4);
  assert.match(await uiText(), /Two minutes da/i);
  await page.screenshot({ path: "test-results/gen5-02-opening.png" });

  await page.getByRole("button", { name: /Enter Bedroom/i }).click();
  await frames(6);
  assert.match(await uiText(), /₹70/);
  assert.match(await uiText(), /RELAXED/);
  await page.screenshot({ path: "test-results/gen5-03-bedroom.png" });

  // 3. Bedroom -> Lunchbox -> Guest Room -> Sibling Choice -> Betrayal
  await walk("d", 42);
  await press("e"); // Take lunchbox
  await walk("d", 120);
  await press("e"); // Open Sibling negotiation
  const choiceTxt = await uiText();
  assert.match(choiceTxt, /YOUNGER SIBLING/i);
  assert.match(choiceTxt, /Counter with ₹30/i);
  await page.screenshot({ path: "test-results/gen5-05-choice.png" });

  await press("1"); // Counteroffer ₹30
  await frames(125); // 2.08s -> ?demo Chithi ₹100 betrayal fires
  const betrayTxt = await uiText();
  assert.match(betrayTxt, /₹40/);
  assert.match(betrayTxt, /CONTRACT TERMINATED/i);
  await page.screenshot({ path: "test-results/gen5-06-betrayal.png" });

  // 4. Pause / Resume + Mute toggle
  await press("Escape");
  assert.match(await uiText(), /PAUSED/i);
  await page.getByRole("button", { name: "MUTE", exact: true }).click();
  await frames(2);
  assert.match(await uiText(), /UNMUTE/i);
  await page.getByRole("button", { name: /RESUME/i }).click();
  await frames(2);

  // 5. Kitchen Sink Wash -> Amma Permission -> Gate Victory (at 1366x768)
  await page.setViewportSize({ width: 1366, height: 768 });
  await frames(4);
  await walk("s", 20);
  await walk("d", 106);
  await walk("w", 40);
  await walk("d", 75);
  await press("e"); // Wash lunchbox at sink
  await walk("a", 40);
  await walk("s", 40);
  await press("e"); // Talk to Amma
  await press("1"); // Promise 7 PM -> Permission Granted!
  assert.match(await uiText(), /PERMISSION GRANTED/i);

  await walk("d", 40);
  await walk("s", 180);
  await walk("d", 20);
  await checkNoOverflow("gate-1366x768");
  await press("e"); // Exit through Gate!

  // Beat 1: Victory dossier MUST NOT prematurely spoil Arjun's cancellation gag
  const beat1Txt = await uiText();
  assert.match(beat1Txt, /THE RESPONSIBLE CHILD/i);
  assert.doesNotMatch(beat1Txt, /plan cancelled/i);

  // Beat 2: Wait 1050ms real timer -> Arjun cancellation gag appears cleanly
  await page.waitForTimeout(1050);
  const beat2Txt = await uiText();
  assert.match(beat2Txt, /plan cancelled/i);
  await page.screenshot({ path: "test-results/gen5-09-victory.png" });

  // 6. Retry via R -> verify clean reset back to ₹70
  await press("r");
  await frames(4);
  assert.match(await uiText(), /₹70/);

  // 7. Wide desktop (1920x1080) + smaller viewports (768x1024, 390x844)
  for (const [w, h, tag] of [
    [1920, 1080, "1920x1080"],
    [768, 1024, "768x1024"],
    [390, 844, "390x844"],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await frames(6);
    await checkNoOverflow(tag);
    await page.screenshot({ path: `test-results/gen5-vp-${tag}.png` });
  }

  assert.deepEqual(errors, []);
  console.log(
    "PASS • Menu Keys, Opening, Bedroom, Sibling Choice, Betrayal, Pause/Mute, Permission, Gate Victory + Beat-2 Gag, Retry Reset, 1280x720, 1366x768, 1920x1080, 768x1024, 390x844 • Errors: 0",
  );
} finally {
  await browser?.close();
  server.httpServer.close();
}
