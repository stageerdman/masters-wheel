// FIX-LAGGING v3 soak (updates/2026-12-22 FIX-LAGGING - OPEN/update v3.md):
// drives the REAL Performance Review page (the static export in out/) in
// WebKit like the user does — jump around the call by clicking transcript
// lines and scorecard timestamps, typing a few notes between jumps — and
// samples what could pile up. The Tauri backend is faked (fakeBridge.mjs,
// reads the real library, never writes disk); the video streams through the
// app's real media server.
//
//   npx next build   # refresh out/ first
//   npm run perf:review-soak -- [--seeks 300] [--chars 10] [--dwell-ms 300]
import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { webkit } from "playwright";
import { trackerBundle } from "./harness.mjs";
import { startMediaServer } from "./mediaServer.mjs";
import { startStaticServer } from "./staticServer.mjs";
import { createBridgeHandler } from "./fakeBridge.mjs";
import { installFakeTauri } from "./tauriShim.mjs";
import { findGrowth, LIMITS } from "./growth.mjs";
import { processTreeMB } from "./processMemory.mjs";

const RESULTS_DIR = "updates/2026-12-22 FIX-LAGGING - OPEN";
const DOCS = join(homedir(), "Documents");
const RECORD_ID = "2026-12-22 Impromptu Google Meet Meeting";
const RECORD_TITLE = "Jakub Tysler - Roleplay";
const VIDEO_DIR = join(homedir(), "Downloads", "Down");
const VIDEO_FILE = "Alina - Roleplay 2.mp4";
const APP_MEDIA_PREFIX = "http://127.0.0.1:47821/";
const SAMPLE_EVERY = 20;
const SEEK_TIMEOUT_MS = 5000;
const TIMESTAMP_RE = /^\s*\d{1,2}:\d{2}(:\d{2})?\s*$/;
const TRANSCRIPT_LINES = 'button[title*=" · "]';
const SCORECARD_ROWS = "button[aria-expanded]:not([aria-label])";

const SOAK_LIMITS = {
  ...LIMITS,
  domNodes: { up: 200, ratio: 1.1 },
  keyLatencyMs: { up: 30, ratio: 2 },
  seekMsAvg: { up: 100, ratio: 2 },
};

const { values: opts } = parseArgs({
  options: {
    seeks: { type: "string", default: "300" },
    chars: { type: "string", default: "10" },
    "dwell-ms": { type: "string", default: "300" },
  },
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Deterministic "random" picks so two runs click the same things.
function picker(seed = 7) {
  let state = seed;
  return (n) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state % n;
  };
}

async function openPage(browser, appUrl, videoUrl, bridge, errors) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.exposeFunction("__mwBridge", (cmd, args, options) => bridge.handle(cmd, args, options));
  await page.addInitScript({ content: await trackerBundle() });
  await page.addInitScript(installFakeTauri, {
    videoUrl,
    appMediaPrefix: APP_MEDIA_PREFIX,
    splitState: { linePx: 400, bottomKind: "transcript", activeTop: "scorecard" },
  });
  await page.goto(`${appUrl}/performance-review`);
  await page.getByText(RECORD_TITLE).first().click();
  await page.waitForFunction(() => document.querySelector("video")?.readyState >= 1, null, { timeout: 30000 });
  return page;
}

// Arms a `seeked` watcher, runs the click, and returns the seek's ms (null = never).
async function timedSeek(page, click) {
  await page.evaluate((timeoutMs) => {
    const video = document.querySelector("video");
    const start = performance.now();
    window.__mwSeek = new Promise((resolve) => {
      const done = () => resolve(Math.round(performance.now() - start));
      video.addEventListener("seeked", done, { once: true });
      setTimeout(() => {
        video.removeEventListener("seeked", done);
        resolve(null);
      }, timeoutMs);
    });
  }, SEEK_TIMEOUT_MS);
  await click();
  return page.evaluate(() => window.__mwSeek);
}

async function clickTranscriptLine(page, pick) {
  const lines = page.locator(TRANSCRIPT_LINES);
  await lines.nth(pick(await lines.count())).click();
}

// Opens scorecard rows as needed, like a user reading the reasoning.
async function clickScorecardTimestamp(page, pick) {
  const rows = page.locator(SCORECARD_ROWS);
  const count = await rows.count();
  for (let tries = 0; tries < count; tries++) {
    const header = rows.nth(pick(count));
    if ((await header.getAttribute("aria-expanded")) === "false") await header.click();
    const stamps = header.locator("..").locator("button").filter({ hasText: TIMESTAMP_RE });
    const n = await stamps.count();
    if (n > 0) return stamps.nth(pick(n)).click();
  }
  throw new Error("no scorecard timestamps found");
}

async function typeNotes(page, count, seekIndex) {
  await page.locator('textarea[aria-label="Notes"]').focus();
  await page.keyboard.type(` s${seekIndex}:`.padEnd(count, "x"), { delay: 40 });
}

function perInterval(now, before) {
  return Object.fromEntries(Object.entries(now).map(([k, v]) => [k, v - (before?.[k] ?? 0)]));
}

async function sample(page, server, bridge, seekIndex, seeks, previous) {
  const perf = await page.evaluate(() => window.__mwPerf.snapshot());
  const dom = await page.evaluate(() => ({
    domNodes: document.getElementsByTagName("*").length,
    tauriCallbacks: window.__mwCallbacks.size,
    keyLatency: window.__mwKeyLatency.splice(0),
  }));
  const done = seeks.filter((s) => s !== null);
  const avg = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  return {
    seek: seekIndex,
    seekMsAvg: avg(done),
    seekTimeouts: seeks.length - done.length,
    keyLatencyMs: avg(dom.keyLatency),
    keyLatencyWorstMs: dom.keyLatency.length ? Math.round(Math.max(...dom.keyLatency)) : null,
    fps: perf.frames.fps,
    longFrames: perf.frames.longFrames,
    worstFrameMs: perf.frames.worstMs,
    serverMB: processTreeMB(server.pid),
    browserMB: processTreeMB(process.pid, { skip: [server.pid], includeRoot: false }),
    activeRequests: server.stats.active,
    listeners: perf.listeners,
    listenersByType: perf.listenersByType,
    timers: perf.timers.timeouts + perf.timers.intervals,
    intervals: perf.timers.intervals,
    videos: perf.videos,
    domNodes: dom.domNodes,
    tauriCallbacks: dom.tauriCallbacks,
    liveTauriListens: bridge.stats.liveListens,
    noteWrites: bridge.stats.writes,
    renders: perf.renders,
    rendersThisInterval: perInterval(perf.renders, previous?.renders),
    ipcThisInterval: perInterval(bridge.stats.callsByCmd, previous?.ipc),
    ipc: { ...bridge.stats.callsByCmd },
  };
}

function printRow(row) {
  const r = row.rendersThisInterval;
  console.log(
    [
      `seek ${String(row.seek).padStart(3)}`,
      `seek ${row.seekMsAvg ?? "-"} ms (timeouts ${row.seekTimeouts})`,
      `key ${row.keyLatencyMs ?? "-"}/${row.keyLatencyWorstMs ?? "-"} ms`,
      `fps ${row.fps} long ${row.longFrames} worst ${row.worstFrameMs} ms`,
      `mem ${row.serverMB}/${row.browserMB} MB`,
      `listeners ${row.listeners} timers ${row.timers} (int ${row.intervals})`,
      `dom ${row.domNodes} cb ${row.tauriCallbacks} listens ${row.liveTauriListens}`,
      `writes ${row.noteWrites}`,
      `renders PR ${r.PerformanceReview ?? 0} Hdr ${r.AppHeader ?? 0} Cloud ${r.CloudStatus ?? 0} Share ${r.ShareControl ?? 0} Tr ${r.SpeakerTranscript ?? 0}`,
    ].join(" | ")
  );
}

async function main() {
  const seeksTotal = Number(opts.seeks);
  const chars = Number(opts.chars);
  const dwellMs = Number(opts["dwell-ms"]);
  const media = startMediaServer(VIDEO_DIR);
  const videoUrl = `http://127.0.0.1:${await media.port}/${encodeURIComponent(VIDEO_FILE)}`;
  const app = await startStaticServer("out", Number(process.env.PORT ?? 3599));
  const bridge = createBridgeHandler({ docRoot: DOCS, heroRecordId: RECORD_ID });
  const errors = [];
  const rows = [];
  const pick = picker();
  let browser;
  try {
    browser = await webkit.launch();
    const page = await openPage(browser, app.url, videoUrl, bridge, errors);
    console.log(`review soak: ${seeksTotal} seeks, ${chars} chars of notes between, ${dwellMs} ms dwell`);
    const push = async (i, seeks) => {
      const prev = rows.at(-1);
      rows.push(await sample(page, media, bridge, i, seeks, prev && { renders: prev.renders, ipc: prev.ipc }));
      printRow(rows.at(-1));
    };
    await push(0, []);
    let seeks = [];
    for (let i = 1; i <= seeksTotal; i++) {
      const click = i % 2 ? () => clickTranscriptLine(page, pick) : () => clickScorecardTimestamp(page, pick);
      seeks.push(await timedSeek(page, click));
      await sleep(dwellMs);
      await typeNotes(page, chars, i);
      if (i % SAMPLE_EVERY === 0) {
        await push(i, seeks);
        seeks = [];
      }
    }
  } finally {
    await browser?.close();
    app.stop();
    media.stop();
  }
  const growth = findGrowth(rows, SOAK_LIMITS);
  const out = join(RESULTS_DIR, `review-soak-${seeksTotal}seeks-${chars}chars.json`);
  writeFileSync(out, JSON.stringify({ record: RECORD_TITLE, seeksTotal, chars, dwellMs, pageErrors: errors, unknownIpc: bridge.stats.unknownCmds, rows, growth }, null, 2) + "\n");
  console.log(`wrote ${out}`);
  if (errors.length) console.error(`page errors: ${errors.length}, first: ${errors[0]}`);
  for (const g of growth) console.error(`GREW ${g.metric}: ${g.from} -> ${g.to} (limit ${g.limit})`);
  if (growth.length) process.exitCode = 1;
  else console.log("flat: nothing grew over the run");
}

main().catch((error) => {
  console.error("review-soak failed:", error);
  process.exit(1);
});
