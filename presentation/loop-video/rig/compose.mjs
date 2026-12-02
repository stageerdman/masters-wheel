// Compositor for the 30 s loop video v2 (docs/loop-video/STORYBOARD.md).
// Renders rig/compose.html frame by frame in Chromium (1920x1080, 30 fps)
// from the real-app stills in build/shots, then encodes with ffmpeg.
//   node presentation/loop-video/rig/compose.mjs            # all 900 frames + encode
//   node presentation/loop-video/rig/compose.mjs 3.2 15.5   # just those times -> build/preview
//   node presentation/loop-video/rig/compose.mjs --encode-only
import { chromium } from "playwright";
import path from "node:path";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const build = path.join(here, "..", "build");
const FPS = 30, FRAMES = 900;
const FFMPEG = process.env.FFMPEG || "/opt/homebrew/bin/ffmpeg";
const OUT = path.join(here, "..", "masters-wheel-loop.mov");
const MASTER = path.join(build, "masters-wheel-loop-prores.mov");
const SHOTS = path.join(build, "shots");
const SCALED = path.join(build, "shots-scaled");

// Stills are 3840x2160. Lanczos-downscale once to what the window needs:
// 1536x864 (the window), or 2765x1555 for the two zoomed shots (1.8x).
function prescale() {
  fs.mkdirSync(SCALED, { recursive: true });
  for (const f of fs.readdirSync(SHOTS).filter((f) => f.endsWith(".png"))) {
    const src = path.join(SHOTS, f), dst = path.join(SCALED, f);
    if (fs.existsSync(dst) && fs.statSync(dst).mtimeMs > fs.statSync(src).mtimeMs) continue;
    const big = /^(s4_|s5_|s9_)/.test(f);
    execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-i", src, "-vf", `scale=${big ? "2765:1555" : "1536:864"}:flags=lanczos`, dst]);
  }
}

const u = (p) => pathToFileURL(p).href;
const encodeOnly = process.argv.includes("--encode-only");
const times = process.argv.slice(2).filter((a) => !a.startsWith("--")).map(Number);
const dir = path.join(build, times.length ? "preview" : "frames");
if (encodeOnly) encode();
else await render();

async function render() {
  prescale();
  const html = fs.readFileSync(path.join(here, "compose.html"), "utf8")
    .replace("FONT_URL", u(path.join(root, "node_modules/next/dist/next-devtools/server/font/geist-latin.woff2")))
    .replace("LOGO_URL", u(path.join(root, "public/masters-wheel-logo.png")))
    .replace("SHOTS_URL", u(SCALED))
    .replace("BOXES_JSON", fs.readFileSync(path.join(build, "boxes.json"), "utf8"));
  const pageFile = path.join(build, "compose.gen.html");
  fs.writeFileSync(pageFile, html);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.log("[pageerror]", e.message));
  await page.goto(u(pageFile));
  await page.evaluate(() => window.ready);
  const list = times.length ? times : Array.from({ length: FRAMES }, (_, i) => i / FPS);
  for (let i = 0; i < list.length; i++) {
    await page.evaluate((t) => window.render(t), list[i]);
    const name = times.length ? `t${list[i].toFixed(2)}.png` : `f${String(i).padStart(4, "0")}.png`;
    await page.screenshot({ path: path.join(dir, name) });
    if (i % 90 === 0) console.log("frame", i, "/", list.length);
  }
  await browser.close();
  if (!times.length) encode();
}

// Two encodes from the same frames:
//  - masters-wheel-loop.mov (committed): H.264 High in a QuickTime .mov.
//  - build/masters-wheel-loop-prores.mov (gitignored): ProRes 422 HQ master.
function encode() {
  const input = ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(dir, "f%04d.png")];
  execFileSync(FFMPEG, [...input, "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-profile:v", "high",
    "-pix_fmt", "yuv420p", "-tag:v", "avc1", "-movflags", "+faststart", "-an", OUT], { stdio: "inherit" });
  console.log("wrote", OUT);
  execFileSync(FFMPEG, [...input, "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le",
    "-vendor", "apl0", "-an", MASTER], { stdio: "inherit" });
  console.log("wrote", MASTER);
}
