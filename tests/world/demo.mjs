import { chromium } from "playwright";
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
try {
 const page = await browser.newPage();
 page.setDefaultTimeout(10000);
 await page.goto((process.env.GAME_URL || "http://127.0.0.1:5176/")+"?demo");
 await page.getByRole("button",{name:/Play/}).click();
 await page.keyboard.press("F7");
 await page.getByText(/Fixture • Tumbler/).waitFor();
 await page.keyboard.press("F8");
 await page.getByText("The Prisoner").waitFor();
 await page.keyboard.press("r");
 await page.getByText(/Trust 40/).waitFor();
 await page.keyboard.press("Escape");
 await page.getByText("Paused").waitFor();
 await page.keyboard.press("Escape");
 await page.getByText(/Trust 40/).waitFor();
 console.log("PASS • development demo cues, result, retry, pause and resume");
} finally { await browser.close(); }
