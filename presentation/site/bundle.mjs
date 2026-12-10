// Builds presentation/site/standalone.html: the presentation page as one file
// that works copied anywhere on its own, offline. Font, logo and feature
// visuals become data URIs; the loop film is remuxed losslessly (.mov → .mp4,
// stream copy, same frames) and embedded as base64, turned into a Blob URL at
// load (large data: video URLs are unreliable in Safari).
// Run: npm run site:standalone   (index.html stays the source; edit it, then rebuild)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import ffmpeg from "ffmpeg-static";

const here = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(here, "standalone.html");

// Same mapping the site server uses for files that live outside site/.
const outside = {
  "loop.mov": path.join(here, "../loop-video/masters-wheel-loop.mov"),
  "assets/masters-wheel-logo.png": path.join(here, "../../public/masters-wheel-logo.png"),
};
const types = { ".png": "image/png", ".woff2": "font/woff2" };

const fileFor = (ref) => outside[ref] ?? path.join(here, ref);

function dataUri(ref) {
  const file = fileFor(ref);
  const type = types[path.extname(file)];
  if (!type) throw new Error(`no type for ${ref}`);
  return `data:${type};base64,${fs.readFileSync(file).toString("base64")}`;
}

function loopMp4() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mw-standalone-"));
  const out = path.join(tmp, "loop.mp4");
  try {
    execFileSync(ffmpeg, ["-v", "error", "-i", fileFor("loop.mov"), "-map", "0:v:0", "-c", "copy", "-map_metadata", "-1",
      "-movflags", "+faststart", "-fflags", "+bitexact", "-flags:v", "+bitexact", "-y", out]);
    return fs.readFileSync(out);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const VIDEO_LOADER = `<script>
    // The film travels inside this file; hand it to the video as a Blob URL.
    (() => {
      const v = document.querySelector(".film video"), b64 = document.getElementById("loop-mp4").textContent.trim();
      const bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      v.src = URL.createObjectURL(new Blob([bytes], { type: "video/mp4" }));
      v.play?.().catch(() => {});
    })();
  </script>`;

export function build() {
  let html = fs.readFileSync(path.join(here, "index.html"), "utf8");
  // The font is inlined, so the preload hint has nothing left to fetch.
  html = html.replace(/\s*<link rel="preload"[^>]*>/, "");
  html = html.replace(/url\("(assets\/[^"]+\.woff2)"\)/g, (_, ref) => `url("${dataUri(ref)}")`);
  html = html.replace(/(<link rel="icon" href=")([^"]+)"/, (_, pre, ref) => `${pre}${dataUri(ref)}"`);
  html = html.replace(/(<img\b[^>]*?\bsrc=")([^"]+)"/g, (m, pre, ref) => (ref.startsWith("data:") ? m : `${pre}${dataUri(ref)}"`));
  html = html.replace(/<video src="loop\.mov"/, "<video");
  const film = `<script id="loop-mp4" type="application/octet-stream">${loopMp4().toString("base64")}</script>\n  ${VIDEO_LOADER}`;
  html = html.replace(/(<\/figure>)/, `$1\n  ${film}`);
  return html;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = build();
  fs.writeFileSync(OUT, html);
  console.log(`Wrote ${path.relative(process.cwd(), OUT)} (${(html.length / 1e6).toFixed(2)} MB)`);
}
