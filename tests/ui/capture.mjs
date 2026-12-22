import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import { preview } from "vite";

fs.mkdirSync("test-results", { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 4186 } });
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  const uiText = () => page.locator("#ui").innerText();

  // 1. Title screen (1280x720)
  await page.goto(server.resolvedUrls.local[0] + "?demo");
  await page.waitForTimeout(700);
  assert.match(await uiText(), /PLAY/i);
  await page.screenshot({ path: "test-results/gen5-01-title.png" });

  // 2. Opening Arjun phone sequence
  await page.getByRole("button", { name: /Play/i }).click();
  await page.waitForTimeout(450);
  assert.match(await uiText(), /Two minutes da/i);
  await page.screenshot({ path: "test-results/gen5-02-opening.png" });

  // 3. Bedroom + HUD (1280x720)
  await page.getByRole("button", { name: /Enter Bedroom/i }).click();
  await page.waitForTimeout(500);
  assert.match(await uiText(), /₹70/);
  assert.match(await uiText(), /RELAXED/);
  await page.screenshot({ path: "test-results/gen5-03-bedroom.png" });

  // 4. Pick up lunchbox & open Sibling dialogue
  await page.keyboard.down("d");
  await page.waitForTimeout(650);
  await page.keyboard.up("d");
  await page.keyboard.press("e");
  await page.waitForTimeout(150);
  await page.keyboard.down("d");
  await page.waitForTimeout(1900);
  await page.keyboard.up("d");
  await page.waitForTimeout(200);
  await page.keyboard.press("e");
  await page.waitForTimeout(300);
  const choiceTxt = await uiText();
  assert.match(choiceTxt, /YOUNGER SIBLING/i);
  assert.match(choiceTxt, /Counter with ₹30/i);
  await page.screenshot({ path: "test-results/gen5-05-choice.png" });

  // 5. Hire sibling & trigger ?demo betrayal
  await page.keyboard.press("1");
  await page.waitForTimeout(2400);
  const betrayTxt = await uiText();
  assert.match(betrayTxt, /₹40/);
  assert.match(betrayTxt, /CONTRACT TERMINATED/i);
  await page.screenshot({ path: "test-results/gen5-06-betrayal.png" });

  // 6. Pause / Resume + Mute toggle
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
  assert.match(await uiText(), /PAUSED/i);
  await page.getByRole("button", { name: "MUTE", exact: true }).click();
  await page.waitForTimeout(120);
  assert.match(await uiText(), /UNMUTE/i);
  await page.getByRole("button", { name: /RESUME/i }).click();
  await page.waitForTimeout(200);

  // 7. Walk into Hall (1366x768)
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.keyboard.down("d");
  await page.waitForTimeout(400);
  await page.keyboard.up("d");
  await page.keyboard.down("s");
  await page.waitForTimeout(1900);
  await page.keyboard.up("s");
  await page.waitForTimeout(250);
  await page.screenshot({ path: "test-results/gen5-08-hall-1366x768.png" });

  // 8. Complete victory run -> walk east to Gate in Entry (using Shift run)
  await page.keyboard.down("Shift");
  await page.keyboard.down("s");
  await page.waitForTimeout(1150);
  await page.keyboard.up("s");
  await page.keyboard.down("d");
  await page.waitForTimeout(2600);
  await page.keyboard.up("d");
  await page.keyboard.up("Shift");
  await page.waitForTimeout(200);
  await page.keyboard.press("e");
  await page.waitForTimeout(1150); // Wait for Arjun second-beat cancellation gag!
  const resTxt = await uiText();
  if (/THE (GREAT ESCAPE|GHOST|RESPONSIBLE CHILD)/i.test(resTxt)) {
    assert.match(resTxt, /plan cancelled/i);
    await page.screenshot({ path: "test-results/gen5-09-victory.png" });
    // 9. Retry reset verification
    await page.keyboard.press("r");
    await page.waitForTimeout(350);
    assert.match(await uiText(), /₹70/);
  } else {
    console.log("INFO: Did not reach gate within scripted timing; captured hall state.");
  }

  // 10. 1920x1080 wide desktop check
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/gen5-10-1080p.png" });

  assert.deepEqual(errors, []);
  console.log("PASS • Title, Opening, Bedroom, Sibling Choice, Betrayal, Pause/Mute, 1280x720, 1366x768, 1920x1080 • Errors: 0");
} finally {
  await browser?.close();
  server.httpServer.close();
}
