// Headless end-to-end check of a live share page, in a fresh browser with no
// Microsoft session: the video shows real frames (size + screenshot), seeks,
// and the download link answers with an attachment.
// node check-page.mjs <page-id> [chrome|webkit|chromium] [out-dir]
import { chromium, webkit } from "playwright";
import path from "node:path";

const [id, engine = "chrome", outDir = "."] = process.argv.slice(2);
const url = `https://mw.erdman.xyz/page/${id}`;
const browser = engine === "webkit" ? await webkit.launch() : await chromium.launch(engine === "chrome" ? { channel: "chrome" } : {});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("console", (m) => console.log("  console:", m.type(), m.text().slice(0, 160)));
page.on("crash", () => console.log("  PAGE CRASHED"));
page.on("close", () => console.log("  page closed"));
page.on("response", (r) => { if (r.status() >= 300 || r.request().resourceType() === "media") console.log("  response", r.status(), r.request().resourceType(), r.url().slice(0, 90), r.request().headers().range ?? ""); });

await page.goto(url);
const video = page.locator("video");
await video.waitFor({ state: "attached", timeout: 30000 });
const canPlay = await page.evaluate(() => {
  const v = document.createElement("video");
  return { h264: v.canPlayType('video/mp4; codecs="avc1.640028"'), quicktime: v.canPlayType("video/quicktime") };
});
console.log(engine, "canPlayType", canPlay);

await page.evaluate(() => {
  const v = document.querySelector("video");
  for (const e of ["loadedmetadata", "loadeddata", "error", "stalled", "suspend", "waiting"]) v.addEventListener(e, () => console.log(`video ${e} rs=${v.readyState} ${v.videoWidth}x${v.videoHeight} err=${v.error && v.error.message}`));
});
const waitFrames = (label) =>
  page.waitForFunction(() => { const v = document.querySelector("video"); return v && v.readyState >= 2 && v.videoWidth > 0; }, null, { timeout: 90000 })
    .then(() => console.log(label, "frames ready"))
    .catch(() => console.log(label, "NO frames within 90 s"));

await waitFrames("load");
const state = () => page.evaluate(() => {
  const v = document.querySelector("video");
  const box = v.getBoundingClientRect();
  return { readyState: v.readyState, videoWidth: v.videoWidth, videoHeight: v.videoHeight, box: [Math.round(box.width), Math.round(box.height)], duration: v.duration, currentTime: v.currentTime, error: v.error && v.error.code, display: getComputedStyle(v).display };
});
console.log("after load", await state());
await page.waitForTimeout(3000); // let the decoded first frame paint over the spinner
await page.screenshot({ path: path.join(outDir, `share-${engine}-load.png`) });

await page.evaluate(() => { const v = document.querySelector("video"); v.currentTime = Math.min(600, v.duration / 2); });
await page.waitForFunction(() => { const v = document.querySelector("video"); return !v.seeking && v.readyState >= 2; }, null, { timeout: 90000 }).catch(() => console.log("seek did not settle"));
console.log("after seek", await state());
await page.screenshot({ path: path.join(outDir, `share-${engine}-seek.png`) });

// Frames the browser actually presented while playing (screenshots of
// headless WebKit leave video out, so they can't be the proof there).
const played = await page.evaluate(() => new Promise((resolve) => {
  const v = document.querySelector("video");
  let frames = 0;
  const count = () => { frames += 1; v.requestVideoFrameCallback(count); };
  v.requestVideoFrameCallback(count);
  v.muted = true;
  const from = v.currentTime;
  v.play().catch((e) => resolve({ error: String(e) }));
  setTimeout(() => resolve({ framesPresented: frames, advanced: +(v.currentTime - from).toFixed(2) }), 4000);
}));
console.log("play 4 s", played);
await page.screenshot({ path: path.join(outDir, `share-${engine}-play.png`) });

const href = await page.locator("a[download]").getAttribute("href");
const dl = await fetch(new URL(href, url), { headers: { Range: "bytes=0-0" } });
console.log("download", href, dl.status, dl.headers.get("content-disposition"));
await browser.close();
