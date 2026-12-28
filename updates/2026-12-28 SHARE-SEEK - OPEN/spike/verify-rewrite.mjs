// Checks the Worker's index-first rewrite on a real QuickTime file: ffmpeg
// writes a .mov with moov at the end (like the app's recordings), the
// rewrite (web/share/src/mp4.js) builds the faststart view, and ffmpeg must
// decode every frame of both the same way, with seeks into the middle.
// node verify-rewrite.mjs   (writes into ./out/, not committed)
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ffmpeg from "ffmpeg-static";
import { boxes, faststartPlan, locateMdat } from "../../../web/share/src/mp4.js";

const out = fileURLToPath(new URL("./out/", import.meta.url));
mkdirSync(out, { recursive: true });
const source = `${out}end.mov`;
execFileSync(ffmpeg, ["-y", "-v", "error", "-f", "lavfi", "-i", "testsrc=d=60:s=640x360:r=30", "-f", "lavfi", "-i", "sine=d=60",
  "-c:v", "libx264", "-g", "60", "-c:a", "aac", source]);

const file = new Uint8Array(readFileSync(source));
console.log("source:", boxes(file).map((b) => b.type).join(" "));
const { end } = locateMdat(file.subarray(0, 65536));
const plan = faststartPlan(file.subarray(0, 65536), file.subarray(end), file.length);
const view = new Uint8Array(file.length);
view.set(plan.prefix);
view.set(file.subarray(plan.mdatStart, end), plan.prefix.length);
writeFileSync(`${out}view.mov`, view);
console.log("view:  ", boxes(view).map((b) => b.type).join(" "));

const frames = (path, seek = []) =>
  execFileSync(ffmpeg, ["-v", "error", ...seek, "-i", path, "-f", "framemd5", "-"]).toString().split("\n").filter((l) => !l.startsWith("#")).join("\n");
for (const seek of [[], ["-ss", "31"], ["-ss", "55"]]) {
  const same = frames(source, seek) === frames(`${out}view.mov`, seek);
  console.log(`decode ${seek.join(" ") || "whole file"}: ${same ? "identical" : "DIFFERENT"}`);
  if (!same) process.exitCode = 1;
}
