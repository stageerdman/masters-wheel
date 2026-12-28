// User-test gate (Columbo): a viewer opens a shared review and clicks a
// transcript line in the middle right away, without waiting for the video.
// Times page open -> metadata, and click -> playback really moving.
// PLAYWRIGHT_BROWSERS_PATH=0 node click-at-once.mjs <page-id> [webkit|chromium]
import { chromium, webkit } from "playwright";

const [id, engine = "webkit"] = process.argv.slice(2);
const browser = await (engine === "chromium" ? chromium : webkit).launch();
const page = await browser.newPage();
const t0 = performance.now();
// LOG=1: every video read, as "sent at -> done at  range  bytes".
if (process.env.LOG) {
  const at = () => ((performance.now() - t0) / 1000).toFixed(2);
  const sent = new Map();
  page.on("request", (r) => r.url().endsWith("/video") && sent.set(r, at()));
  page.on("requestfinished", async (r) => {
    if (!sent.has(r)) return;
    const size = (await r.sizes().catch(() => ({}))).responseBodySize ?? "?";
    console.log(`  ${sent.get(r)} -> ${at()} s  ${(await r.allHeaders()).range ?? "no range"}  ${size} B`);
  });
  page.on("requestfailed", (r) => sent.has(r) && console.log(`  ${sent.get(r)} -> ${at()} s  ${r.headers().range ?? "no range"}  cancelled`));
}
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
// SHOT=file.png: what the viewer sees 1 s after the click, while it loads.
const notice = page.locator("[role=status]").first().textContent({ timeout: 1000 }).catch(() => "(none)");
if (process.env.SHOT) setTimeout(() => page.locator("video").screenshot({ path: process.env.SHOT }).catch(() => {}), 1000);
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
console.log(`notice after click: ${await notice}`);
console.log(`${engine}: page ready ${((clickAt - t0) / 1000).toFixed(1)} s; clicked line ${Math.floor(count / 2)}/${count}; playing at ${Math.round(result.t)} s of ${Math.round(result.dur)} s after ${(result.ms / 1000).toFixed(1)} s (paused=${result.paused})`);
await meta;
await browser.close();
