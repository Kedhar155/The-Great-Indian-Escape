import { chromium } from "playwright";
import { preview } from "vite";
import fs from "node:fs";

fs.mkdirSync("test-results", { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 4185 } });
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(server.resolvedUrls.local[0] + "?demo");
  await page.waitForTimeout(800);
  await page.screenshot({ path: "test-results/gen5-01-title.png" });

  // Click Play -> opening message
  await page.getByRole("button", { name: /Play/i }).click();
  await page.waitForTimeout(450);
  await page.screenshot({ path: "test-results/gen5-02-opening.png" });

  // Enter Bedroom
  await page.getByRole("button", { name: /Enter Bedroom/i }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: "test-results/gen5-03-bedroom.png" });

  // Walk east to pick up lunchbox, then to Guest Room for Sibling dialogue
  await page.keyboard.down("d");
  await page.waitForTimeout(650);
  await page.keyboard.up("d");
  await page.keyboard.press("e");
  await page.waitForTimeout(200);
  await page.keyboard.down("d");
  await page.waitForTimeout(1900);
  await page.keyboard.up("d");
  await page.waitForTimeout(250);
  await page.screenshot({ path: "test-results/gen5-04-guest.png" });

  // Trigger Sibling negotiation choice if nearby
  await page.keyboard.press("e");
  await page.waitForTimeout(350);
  await page.screenshot({ path: "test-results/gen5-05-choice.png" });

  // Select Counteroffer with ₹30 and wait 2.3s for Betrayal event in ?demo
  await page.keyboard.press("1");
  await page.waitForTimeout(2400);
  await page.screenshot({ path: "test-results/gen5-06-betrayal.png" });

  // Pause modal
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/gen5-07-pause.png" });
  await page.keyboard.press("Escape");

  // Walk south into Hall to see Appa, sofa, TV, green woven rug & tumbler
  await page.keyboard.down("d");
  await page.waitForTimeout(400);
  await page.keyboard.up("d");
  await page.keyboard.down("s");
  await page.waitForTimeout(1900);
  await page.keyboard.up("s");
  await page.waitForTimeout(250);
  await page.screenshot({ path: "test-results/gen5-08-hall.png" });

  // Test 1920x1080 wide desktop viewport
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: "test-results/gen5-09-hall-1080p.png" });

  console.log("Screenshots captured. Errors:", errors.length, errors);
} finally {
  await browser?.close();
  server.httpServer.close();
}
