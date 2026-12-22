import { chromium } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
const server = await preview({ preview: { host: "127.0.0.1", port: 4192 } });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  for (const [difficulty, countdown] of [
    ["easy", "06:00"],
    ["medium", "05:00"],
    ["hard", "04:05"],
    ["parents", "03:30"],
  ]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.resolvedUrls.local[0]);
    await page.getByRole("button", { name: /play/i }).click();
    await page.locator('[data-difficulty="' + difficulty + '"]').click();
    await page.getByRole("button", { name: /continue to arjun/i }).click();
    await page.getByRole("button", { name: /enter bedroom/i }).click();
    await page.getByText(countdown, { exact: true }).waitFor({ timeout: 2500 });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
    const before = await page.locator("#ui").innerText();
    await page.waitForTimeout(1100);
    assert.equal(await page.locator("#ui").innerText(), before);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(difficulty, countdown, "PASS");
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
