// Builds the fake "video call" clip for Peter's record (storyboard §5):
// two dark tiles (PO / You), a soft voice ring that pulses on whoever talks.
// No faces. 40 minutes long so seeks to 14:32 work. Output: ../build/call.mp4
// Tiles are drawn in Chromium (Geist font), then stitched by ffmpeg.
// node presentation/loop-video/rig/make-call-video.mjs
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..", "..");
const build = path.join(here, "..", "build", "call");
fs.mkdirSync(build, { recursive: true });
const font = path.join(root, "node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf");
const FPS = 15, DUR = 2400, LEVELS = 8;

const html = (speaker, level) => `<!doctype html><style>
@font-face{font-family:G;src:url(data:font/ttf;base64,${fs.readFileSync(font).toString("base64")})}
body{margin:0;width:1920px;height:1080px;background:#111317;font-family:G;color:#d8dce4;display:flex;gap:40px;align-items:center;justify-content:center}
.t{position:relative;width:900px;height:980px;background:#1c1f25;border-radius:20px;display:grid;place-items:center}
.a{width:320px;height:320px;border-radius:50%;background:#2a2f38;display:grid;place-items:center;font-size:116px;letter-spacing:.02em}
.n{position:absolute;left:28px;bottom:24px;font-size:40px;color:#c9ced8;background:rgba(0,0,0,.35);padding:6px 14px;border-radius:10px}
.on .a{box-shadow:0 0 0 ${4 + level}px rgba(91,140,255,${0.85 - level * 0.07}),0 0 ${18 + level * 4}px ${6 + level * 2}px rgba(91,140,255,.25)}
.on{outline:3px solid rgba(91,140,255,.7)}
</style>
<div class="t ${speaker === "peter" ? "on" : ""}"><div class="a">PO</div><div class="n">Peter Ondrus</div></div>
<div class="t ${speaker === "you" ? "on" : ""}"><div class="a">You</div><div class="n">You</div></div>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const sp of ["peter", "you"]) {
  for (let l = 0; l < LEVELS; l++) {
    await page.setContent(html(sp, l));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(build, `${sp}_${l}.png`) });
  }
}
await browser.close();

// Who talks when: matches the transcript fixture, then alternating 7 s turns.
const speakerAt = (t) => {
  if (t < 11) return "you";
  if (t < 17) return "peter";
  if (t < 22) return "you";
  if (t < 29) return "peter";
  if (t < 36) return "you";
  return Math.floor((t - 36) / 7) % 2 === 0 ? "peter" : "you";
};
// Concat list: one entry per run of identical frames.
const lines = [];
let prev = null, run = 0;
const flush = () => prev && lines.push(`file '${prev}'`, `duration ${(run / FPS).toFixed(4)}`);
for (let i = 0; i < FPS * DUR; i++) {
  const t = i / FPS;
  const lvl = Math.round(((Math.sin(t * 5) + 1) / 2) * (LEVELS - 1));
  const img = path.join(build, `${speakerAt(t)}_${lvl}.png`);
  if (img === prev) run++;
  else { flush(); prev = img; run = 1; }
}
flush();
lines.push(`file '${prev}'`);
const list = path.join(build, "list.txt");
fs.writeFileSync(list, lines.join("\n"));

const out = path.join(here, "..", "build", "call.mp4");
execFileSync("/opt/homebrew/bin/ffmpeg", [
  "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list,
  "-vf", `fps=${FPS},format=yuv420p`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "22",
  "-g", String(FPS * 2), "-movflags", "+faststart", out,
], { stdio: "inherit" });
console.log("wrote", out);
