// Contact sheets of the rendered frames for review: one sheet per 4 s,
// a frame every 1/6 s (6x4 grid). Output: build/review/sheet_XX.png
// node presentation/loop-video/rig/review.mjs [startFrame endFrame step]
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const build = path.join(here, "..", "build");
const out = path.join(build, "review");
fs.mkdirSync(out, { recursive: true });
const [a = 0, b = 899, step = 5] = process.argv.slice(2).map(Number);
const frames = [];
for (let f = a; f <= b; f += step) frames.push(f);
for (let s = 0; s * 24 < frames.length; s++) {
  const chunk = frames.slice(s * 24, s * 24 + 24);
  const list = path.join(out, "list.txt");
  fs.writeFileSync(list, chunk.map((f) => `file '${path.join(build, "frames", `f${String(f).padStart(4, "0")}.png`)}'`).join("\n"));
  const name = path.join(out, `sheet_${a}_${String(s).padStart(2, "0")}.png`);
  execFileSync("/opt/homebrew/bin/ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list,
    "-vf", "scale=480:270,tile=6x4:padding=4:color=gray", "-frames:v", "1", name]);
  console.log(name, chunk[0], "-", chunk[chunk.length - 1]);
}
