// FIX-LAGGING stress run (updates/2026-12-22 FIX-LAGGING - OPEN): opens a
// real call video in WebKit through the app's own media server and pauses,
// seeks and replays it like a user analysing a call, sampling the perf
// tracker and the server as it goes.
//
//   npm run perf:video-stress -- [--cycles 300] [--wins 0] [--pause-ms 150] [--video <hero path>]
//
// Writes one JSON per run next to the update plan.
import { readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative } from "node:path";
import { parseArgs } from "node:util";
import { launchSilentWebKit, newSilentPage, assertSilent } from "./silence.mjs";
import { startHarness } from "./harness.mjs";
import { freshRequestMs, startMediaServer } from "./mediaServer.mjs";
import { findGrowth } from "./growth.mjs";
import { processTreeMB } from "./processMemory.mjs";

const LIBRARY = join(homedir(), "Documents", "Master's Wheel");
const RESULTS_DIR = "updates/2026-12-22 FIX-LAGGING - OPEN";
const SEEK_TIMEOUT_MS = 5000;
const SAMPLE_EVERY = 10;

const { values: opts } = parseArgs({
  options: {
    cycles: { type: "string", default: "300" },
    wins: { type: "string", default: "0" },
    // How long each pause lasts; a user reading the transcript pauses for seconds.
    "pause-ms": { type: "string", default: "150" },
    video: { type: "string" },
  },
});

function findHeroVideo() {
  for (const space of readdirSync(LIBRARY, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const records = join(LIBRARY, space.name, "records");
    for (const record of safeList(records)) {
      const hero = safeList(join(records, record)).find((f) => /^hero\.(mp4|m4v|mov)$/i.test(f));
      if (hero) return join(records, record, hero);
    }
  }
  throw new Error(`no hero video under ${LIBRARY}; pass --video <path>`);
}

function safeList(dir) {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// One user gesture: play a moment, pause, jump somewhere else. Returns how
// long the seek took (ms) or null if it never finished.
async function pauseSeekReplay(page, pauseMs) {
  return page.evaluate(async ([timeoutMs, pauseMs]) => {
    const video = document.getElementById("hero");
    await video.play().catch(() => {});
    await new Promise((r) => setTimeout(r, 250));
    video.pause();
    await new Promise((r) => setTimeout(r, pauseMs));
    const start = performance.now();
    const seeked = new Promise((resolve) => {
      const done = () => resolve(Math.round(performance.now() - start));
      video.addEventListener("seeked", done, { once: true });
      setTimeout(() => {
        video.removeEventListener("seeked", done);
        resolve(null);
      }, timeoutMs);
    });
    video.currentTime = Math.random() * (video.duration || 60);
    return seeked;
  }, [SEEK_TIMEOUT_MS, pauseMs]);
}

async function sample(page, server, videoUrl, cycle, seeks) {
  const perf = await page.evaluate(() => window.__mwPerf.snapshot());
  const done = seeks.filter((s) => s !== null);
  return {
    cycle,
    seekMsAvg: done.length ? Math.round(done.reduce((a, b) => a + b, 0) / done.length) : null,
    seekTimeouts: seeks.length - done.length,
    activeRequests: server.stats.active,
    serverRequests: server.stats.requests,
    freshRequestMs: await freshRequestMs(videoUrl),
    fps: perf.frames.fps,
    longFrames: perf.frames.longFrames,
    serverMB: processTreeMB(server.pid),
    // Everything this script started except the media server: WebKit's
    // UI, web content and media processes.
    browserMB: processTreeMB(process.pid, { skip: [server.pid], includeRoot: false }),
    listeners: perf.listeners,
    timers: perf.timers.timeouts + perf.timers.intervals,
    videos: perf.videos,
  };
}

function printRow(row) {
  console.log(
    [
      `cycle ${String(row.cycle).padStart(4)}`,
      `seek avg ${row.seekMsAvg ?? "-"} ms`,
      `timeouts ${row.seekTimeouts}`,
      `open requests ${row.activeRequests}`,
      `fresh ${row.freshRequestMs ?? "HUNG"} ms`,
      `fps ${row.fps} (long ${row.longFrames})`,
      `mem server ${row.serverMB} / browser ${row.browserMB} MB`,
      `listeners ${row.listeners}`,
      `timers ${row.timers}`,
      `videos ${row.videos}`,
    ].join(" | ")
  );
}

async function main() {
  const cycles = Number(opts.cycles);
  const wins = Number(opts.wins);
  const pauseMs = Number(opts["pause-ms"]);
  const hero = opts.video ?? findHeroVideo();
  const root = dirname(dirname(hero));
  const server = startMediaServer(root);
  const mediaPort = await server.port;
  const videoUrl = `http://127.0.0.1:${mediaPort}/${relative(root, hero).split("/").map(encodeURIComponent).join("/")}`;
  const harness = await startHarness(Number(process.env.PORT ?? 3599), videoUrl, wins);
  const browser = await launchSilentWebKit();
  const rows = [];
  try {
    const page = await newSilentPage(browser);
    await page.goto(harness.url);
    await assertSilent(page);
    await page.waitForFunction(() => document.getElementById("hero").readyState >= 1, null, { timeout: 30000 });
    console.log(`video ${basename(dirname(hero))}/${basename(hero)} via ${videoUrl}, ${cycles} cycles, ${wins} clip players, ${pauseMs} ms pauses`);
    let seeks = [];
    rows.push(await sample(page, server, videoUrl, 0, seeks));
    printRow(rows.at(-1));
    for (let cycle = 1; cycle <= cycles; cycle++) {
      seeks.push(await pauseSeekReplay(page, pauseMs));
      if (cycle % SAMPLE_EVERY === 0) {
        await sleep(300); // let the server's 200 ms stats line catch up
        rows.push(await sample(page, server, videoUrl, cycle, seeks));
        printRow(rows.at(-1));
        seeks = [];
      }
    }
  } finally {
    await browser.close();
    harness.stop();
    server.stop();
  }
  const out = join(RESULTS_DIR, `stress-${cycles}cycles-${wins}wins-${pauseMs}msPause.json`);
  const growth = findGrowth(rows);
  writeFileSync(out, JSON.stringify({ video: basename(hero), cycles, wins, pauseMs, rows, growth }, null, 2) + "\n");
  console.log(`wrote ${out}`);
  if (growth.length) {
    for (const g of growth) console.error(`GREW ${g.metric}: ${g.from} -> ${g.to} (limit ${g.limit})`);
    process.exitCode = 1;
  } else {
    console.log("flat: nothing grew over the run");
  }
}

main().catch((error) => {
  console.error("video-stress failed:", error);
  process.exit(1);
});
