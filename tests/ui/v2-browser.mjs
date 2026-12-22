import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";

const server = await preview({ preview: { host: "127.0.0.1", port: 4189 } });
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
  });

  const uiText = () => page.locator("#ui").innerText();
  const checkNoOverflow = async (label) => {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    assert.equal(overflow, false, `Horizontal overflow at ${label}`);
  };

  // 1. Title screen (1280x720)
  await page.goto(server.resolvedUrls.local[0] + "?demo");
  await page.waitForSelector(".pd-menu-item", { state: "visible", timeout: 6000 });
  assert.match(await uiText(), /PLAY/i);
  await checkNoOverflow("title-1280x720");

  // 2. Title -> Chapter & Difficulty Selection via keyboard
  await page.keyboard.press("Enter");
  await page.waitForSelector(".pd-campaign-panel", { state: "visible" });
  const campTxt = await uiText();
  assert.match(campTxt, /THE WEEKEND/i);
  assert.match(campTxt, /LOCKED/i);
  assert.match(campTxt, /INDIAN PARENTS/i);
  assert.match(campTxt, /NORMAL/i);

  // Select Easy then back to Normal (medium)
  await page.locator('[data-difficulty="easy"]').click();
  assert.equal(
    await page.locator('[data-difficulty="easy"]').getAttribute("aria-pressed"),
    "true",
  );
  await page.locator('[data-difficulty="medium"]').click();
  assert.equal(
    await page.locator('[data-difficulty="medium"]').getAttribute("aria-pressed"),
    "true",
  );

  // 3. Continue to Arjun opening message -> Enter Bedroom
  await page.getByRole("button", { name: /CONTINUE TO ARJUN/i }).click();
  await page.waitForSelector(".pd-opening-card", { state: "visible" });
  assert.match(await uiText(), /Two minutes da/i);
  await page.keyboard.press("Enter");

  // 4. In-play HUD verification (1280x720, 1366x768, 390x844 with physical keyboard!)
  await page.waitForTimeout(350);
  const hudTxt = await uiText();
  assert.match(hudTxt, /₹70/);
  assert.match(hudTxt, /ROUTINE 0%/i);
  await checkNoOverflow("hud-1280x720");

  for (const [w, h, tag] of [
    [1366, 768, "1366x768"],
    [390, 844, "390x844"],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(250);
    await checkNoOverflow(`hud-${tag}`);
  }

  // Test physical keyboard Escape -> Pause (shows Chapters button) -> Mute -> Resume at 390x844
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  const pauseTxt = await uiText();
  assert.match(pauseTxt, /PAUSED/i);
  assert.match(pauseTxt, /CHAPTERS/i);
  await page.getByRole("button", { name: "MUTE", exact: true }).click();
  await page.waitForTimeout(100);
  assert.match(await uiText(), /UNMUTE/i);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  assert.deepEqual(errors, []);
  console.log(
    "PASS • v2 Screen Flow (Title -> Chapters -> Difficulty -> Arjun -> Bedroom -> Pause/Mute) across 1280x720, 1366x768, 390x844 • Errors: 0",
  );
} finally {
  await browser?.close();
  server.httpServer.close();
}
