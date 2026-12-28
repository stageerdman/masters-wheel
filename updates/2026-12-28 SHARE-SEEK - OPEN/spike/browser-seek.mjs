// Reproduces a transcript jump on a live share page in a real browser engine:
// opens the page, waits for metadata, then jumps (exactly like SharedReview's
// seek(): currentTime, scrollIntoView, play) to 10%, 50% and 90% of the video,
// timing each until playback really moves. Logs every video request with its
// Range header, status and where it went.
// [EXPIRE=1 | WAIT_MIN=65] PLAYWRIGHT_BROWSERS_PATH=0 node browser-seek.mjs <page-id|url> [webkit|chromium] [timeout-s]
import { chromium, webkit } from "playwright";

const [target, engine = "webkit", timeoutArg = "30"] = process.argv.slice(2);
const url = target.startsWith("http") ? target : `https://mw.erdman.xyz/page/${target}`;
const timeoutMs = Number(timeoutArg) * 1000;
const t0 = performance.now();
const at = () => `${((performance.now() - t0) / 1000).toFixed(1)}s`;

const browser = await (engine === "chromium" ? chromium : webkit).launch();
const page = await browser.newPage();
page.on("request", (req) => {
  if (req.resourceType() !== "media" && !/video|microsoftpersonalcontent|onedrive/.test(req.url())) return;
  const host = new URL(req.url()).host;
  console.log(`${at()} -> ${req.method()} ${host}${host.includes("erdman") ? new URL(req.url()).pathname : ""} range=${req.headers().range ?? "-"}`);
});
page.on("response", (res) => {
  const req = res.request();
  if (req.resourceType() !== "media" && !/video|microsoftpersonalcontent/.test(res.url())) return;
  console.log(`${at()} <- ${res.status()} ${new URL(res.url()).host} content-range=${res.headers()["content-range"] ?? "-"}`);
});
page.on("requestfailed", (req) => {
  if (req.resourceType() === "media") console.log(`${at()} xx ${new URL(req.url()).host} ${req.failure()?.errorText}`);
});

await page.goto(url);
await page.waitForSelector("video");
const duration = await page.evaluate(() => new Promise((resolve, reject) => {
  const video = document.querySelector("video");
  if (video.readyState >= 1) return resolve(video.duration);
  video.addEventListener("loadedmetadata", () => resolve(video.duration), { once: true });
  video.addEventListener("error", () => reject(new Error(`video error ${video.error?.code}`)), { once: true });
}));
console.log(`${at()} metadata: duration ${Math.round(duration)} s`);

// WAIT_MIN=65: keep the page open that long before jumping, past the life of
// any OneDrive download URL (the real-world version of EXPIRE).
if (process.env.WAIT_MIN) {
  console.log(`${at()} waiting ${process.env.WAIT_MIN} min with the page open`);
  await new Promise((resolve) => setTimeout(resolve, Number(process.env.WAIT_MIN) * 60_000));
}

// EXPIRE=1: from here on OneDrive answers 401, as it does once the
// download URL the browser was redirected to passes its hour.
if (process.env.EXPIRE) {
  console.log(`${at()} simulating an expired OneDrive URL from now on`);
  await page.route(/microsoftpersonalcontent/, (route) => route.fulfill({ status: 401, contentType: "text/html", body: "<html></html>" }));
}

async function jump(fraction) {
  const to = duration * fraction;
  const result = await page.evaluate(({ to, timeoutMs }) => new Promise((resolve) => {
    const video = document.querySelector("video");
    const started = performance.now();
    const events = [];
    for (const name of ["seeking", "seeked", "waiting", "playing", "stalled", "canplay", "error"]) {
      video.addEventListener(name, () => events.push(`${name}@${Math.round(performance.now() - started)}`));
    }
    const timer = setInterval(() => {
      const moved = video.currentTime > to + 0.5;
      const elapsed = performance.now() - started;
      if (moved || elapsed > timeoutMs) {
        clearInterval(timer);
        resolve({ ms: moved ? Math.round(elapsed) : null, currentTime: video.currentTime, readyState: video.readyState, networkState: video.networkState, events });
      }
    }, 50);
    video.currentTime = to;
    video.scrollIntoView({ block: "nearest" });
    void video.play().catch((e) => events.push(`play-rejected:${e.name}`));
  }), { to, timeoutMs });
  console.log(`${at()} jump to ${Math.round(fraction * 100)}% (${Math.round(to)} s): ${result.ms === null ? `HUNG after ${timeoutMs / 1000} s` : `playing in ${result.ms} ms`} readyState=${result.readyState} networkState=${result.networkState} events=${result.events.join(",")}`);
  await page.evaluate(() => document.querySelector("video").pause());
}

for (const fraction of [0.1, 0.5, 0.9, 0.5]) await jump(fraction);
await browser.close();
