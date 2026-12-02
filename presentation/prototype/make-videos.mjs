// Renders one fake call video per call in dummy-data.js (SPEC §3):
// two speaker tiles, the active speaker outlined in their transcript colour,
// burned-in captions from the transcript. Exactly `durationSec` long, no sound.
//
//   npm run prototype:videos            all calls
//   npm run prototype:videos -- <id>    one call
//
// Output: presentation/prototype/videos/<call.id>.mp4 (committed; build.mjs
// inlines them). Budget: each ≤ 600 KB, all ≤ 3 MB (realism.test.mjs).
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ffmpeg from "ffmpeg-static";
import { chromium } from "playwright";
import { initials, mp4DurationSec, speakerOrder, videoFrames } from "./runtime/realism/steps.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "videos");
const SPEAKER_COLORS = ["#2563eb", "#d97706", "#0d9488", "#7c3aed"]; // --color-speaker-1..4 (globals.css)

function loadData() {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(join(HERE, "dummy-data.js"), "utf8"), sandbox);
  return sandbox.window.PROTOTYPE_DATA;
}

function hexAlpha(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function template(fontBase64) {
  return `<!doctype html><html><head><style>
@font-face { font-family: Geist; src: url(data:font/woff2;base64,${fontBase64}) format("woff2"); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 640px; height: 360px; overflow: hidden; background: #15171c; font-family: Geist, sans-serif; -webkit-font-smoothing: antialiased; }
#title { position: absolute; left: 16px; top: 16px; font-weight: 500; font-size: 12px; line-height: 16px; color: rgba(255,255,255,0.55); }
.tile { position: absolute; top: 56px; width: 296px; height: 200px; border-radius: 10px; background: #23262d; }
.tile.active { box-shadow: inset 0 0 0 2px var(--c); }
#left { left: 16px; } #right { left: 328px; }
.avatar { position: absolute; left: 112px; top: 64px; width: 72px; height: 72px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 26px; color: #fff; }
.name { position: absolute; left: 10px; bottom: 10px; right: 10px; font-weight: 500; font-size: 13px; line-height: 16px; color: rgba(255,255,255,0.85); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#caption-wrap { position: absolute; left: 40px; width: 560px; bottom: 16px; display: flex; justify-content: center; }
#caption { max-width: 560px; font-weight: 500; font-size: 15px; line-height: 1.35; color: #fff; background: rgba(0,0,0,0.6); border-radius: 6px; padding: 6px 10px; text-align: center;
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
#caption:empty { display: none; }
</style></head><body>
<div id="title"></div>
<div class="tile" id="left"><div class="avatar"></div><div class="name"></div></div>
<div class="tile" id="right"><div class="avatar"></div><div class="name"></div></div>
<div id="caption-wrap"><div id="caption"></div></div>
</body></html>`;
}

async function renderCall(page, call, workDir) {
  const order = speakerOrder(call);
  const colorOf = (who) => SPEAKER_COLORS[Math.max(0, order.indexOf(who)) % SPEAKER_COLORS.length];
  const tiles = {
    left: { who: "You", label: "You" },
    right: { who: call.client, label: `${call.client} · ${call.company}` },
  };
  await page.evaluate(
    ({ title, tiles }) => {
      document.getElementById("title").textContent = title;
      for (const [id, t] of Object.entries(tiles)) {
        const el = document.getElementById(id);
        el.style.setProperty("--c", t.color);
        el.querySelector(".avatar").style.background = t.avatarBg;
        el.querySelector(".avatar").textContent = t.initials;
        el.querySelector(".name").textContent = t.label;
      }
    },
    {
      title: call.title,
      tiles: Object.fromEntries(
        Object.entries(tiles).map(([id, t]) => [
          id,
          { ...t, color: colorOf(t.who), avatarBg: hexAlpha(colorOf(t.who), 0.35), initials: initials(t.who) },
        ])
      ),
    }
  );

  const frames = videoFrames(call);
  const cache = new Map();
  const list = [];
  for (const frame of frames) {
    const key = `${frame.speaker ?? ""}\u0000${frame.caption ?? ""}`;
    let file = cache.get(key);
    if (!file) {
      file = join(workDir, `${call.id}-${String(cache.size).padStart(4, "0")}.png`);
      await page.evaluate(
        ({ active, caption }) => {
          document.getElementById("left").classList.toggle("active", active === "left");
          document.getElementById("right").classList.toggle("active", active === "right");
          document.getElementById("caption").textContent = caption ?? "";
        },
        {
          active: frame.speaker == null ? null : frame.speaker === "You" ? "left" : "right",
          caption: frame.caption,
        }
      );
      await page.screenshot({ path: file, type: "png" });
      cache.set(key, file);
    }
    list.push({ file, duration: frame.end - frame.start });
  }

  // Concat demuxer: per-image duration; the last image is listed twice (ffmpeg quirk).
  const lines = ["ffconcat version 1.0"];
  for (const { file, duration } of list) lines.push(`file '${file}'`, `duration ${duration}`);
  lines.push(`file '${list[list.length - 1].file}'`);
  const listFile = join(workDir, `${call.id}.txt`);
  writeFileSync(listFile, lines.join("\n") + "\n");

  const out = join(OUT, `${call.id}.mp4`);
  execFileSync(
    ffmpeg,
    [
      "-y", "-loglevel", "error",
      "-f", "concat", "-safe", "0", "-i", listFile,
      // tpad + -t: the concat demuxer drops the last image's duration; pad it back, cut exactly.
      "-vf", "fps=1,tpad=stop_mode=clone:stop_duration=120",
      "-fps_mode", "cfr",
      "-c:v", "libx264", "-preset", "veryslow", "-tune", "stillimage", "-crf", "30",
      "-pix_fmt", "yuv420p", "-r", "1", "-g", "240",
      "-t", String(call.durationSec),
      "-movflags", "+faststart", "-an",
      out,
    ],
    { stdio: "inherit" }
  );
  const size = statSync(out).size;
  const duration = mp4DurationSec(readFileSync(out));
  console.log(`${call.id}.mp4  ${(size / 1024).toFixed(0)} KB  ${duration?.toFixed(1)} s (want ${call.durationSec})  ${cache.size} distinct frames`);
}

async function main() {
  const data = loadData();
  const only = process.argv[2];
  const calls = only ? data.calls.filter((c) => c.id === only) : data.calls;
  if (!calls.length) throw new Error(`No call with id "${only}"`);
  mkdirSync(OUT, { recursive: true });
  const workDir = mkdtempSync(join(tmpdir(), "mw-videos-"));
  const font = readFileSync(join(HERE, "fonts", "geist-latin.woff2")).toString("base64");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
    await page.setContent(template(font));
    await page.evaluate(async () => {
      await document.fonts.load('500 15px "Geist"');
      await document.fonts.load('600 26px "Geist"');
      if (!document.fonts.check('500 15px "Geist"')) throw new Error("Geist did not load");
    });
    for (const call of calls) await renderCall(page, call, workDir);
  } finally {
    await browser.close();
    rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
