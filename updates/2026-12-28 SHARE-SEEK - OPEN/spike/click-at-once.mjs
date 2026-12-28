// User-test gate (Columbo): a viewer opens a shared review and clicks a
// transcript line in the middle right away, without waiting for the video.
// Times page open -> metadata, and click -> playback really moving.
// PLAYWRIGHT_BROWSERS_PATH=0 node click-at-once.mjs <page-id> [webkit|chromium]
import { chromium, webkit } from "playwright";

const [id, engine = "webkit"] = process.argv.slice(2);
const browser = await (engine === "chromium" ? chromium : webkit).launch();
const page = await browser.newPage();
const t0 = performance.now();
await page.goto(`https://mw.erdman.xyz/page/${id}`);
await page.waitForSelector("video");
const lines = page.locator("button", { hasText: /\d+:\d\d/ });
await lines.first().waitFor();
const count = await lines.count();
const meta = page.evaluate(() => new Promise((r) => {
  const v = document.querySelector("video");
  if (v.readyState >= 1) return r(performance.now());
  v.addEventListener("loadedmetadata", () => r(performance.now()), { once: true });
}));
const clickAt = performance.now();
await lines.nth(Math.floor(count / 2)).click();
const result = await page.evaluate(() => new Promise((resolve) => {
  const v = document.querySelector("video");
  const start = performance.now();
  let target = null;
  const timer = setInterval(() => {
    if (target === null && v.readyState >= 1) target = v.currentTime;
    const elapsed = performance.now() - start;
    if ((target !== null && v.currentTime > target + 0.5 && !v.paused) || elapsed > 40000) {
      clearInterval(timer);
      resolve({ ms: Math.round(elapsed), t: v.currentTime, dur: v.duration, paused: v.paused });
    }
  }, 50);
}));
console.log(`${engine}: page ready ${((clickAt - t0) / 1000).toFixed(1)} s; clicked line ${Math.floor(count / 2)}/${count}; playing at ${Math.round(result.t)} s of ${Math.round(result.dur)} s after ${(result.ms / 1000).toFixed(1)} s (paused=${result.paused})`);
await meta;
await browser.close();
