// The user's report: click a transcript line, then click the bar further on,
// and each jump hangs 20-40 s. Opens the page, clicks a line near the start,
// then jumps to the given fractions of the video, timing each until playing.
// PLAYWRIGHT_BROWSERS_PATH=0 node seek-again.mjs <page-id> [webkit|chromium] [0.5,0.8,0.3]
import { chromium, webkit } from "playwright";

const [id, engine = "webkit", spots = "0.5,0.8,0.3"] = process.argv.slice(2);
const browser = await (engine === "chromium" ? chromium : webkit).launch();
const page = await browser.newPage();
await page.goto(`https://mw.erdman.xyz/page/${id}`);
const lines = page.locator("button", { hasText: /\d+:\d\d/ });
await lines.first().waitFor();

// Resolves with seconds until currentTime moves 0.5 s past where it landed.
const untilPlaying = () => page.evaluate(() => new Promise((resolve) => {
  const v = document.querySelector("video");
  const start = performance.now();
  let target = null;
  const timer = setInterval(() => {
    if (target === null && v.readyState >= 1 && !v.seeking) target = v.currentTime;
    const elapsed = performance.now() - start;
    if ((target !== null && v.currentTime > target + 0.5 && !v.paused) || elapsed > 60000) {
      clearInterval(timer);
      resolve(`${(elapsed / 1000).toFixed(1)} s (at ${Math.round(v.currentTime)} s, paused=${v.paused})`);
    }
  }, 50);
}));

await lines.nth(3).click();
console.log(`${engine}: line 3 -> playing after ${await untilPlaying()}`);
for (const fraction of spots.split(",").map(Number)) {
  await page.evaluate((f) => { const v = document.querySelector("video"); v.currentTime = v.duration * f; }, fraction);
  console.log(`${engine}: jump to ${Math.round(fraction * 100)}% -> playing after ${await untilPlaying()}`);
}
await browser.close();
