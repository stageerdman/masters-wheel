// Phase 1 spike: encode the real call at a few settings, record size and
// wall time, and pull the same frame from each for a sharpness check.
// Usage: node encode.mjs [probe|run|frames]
import { spawnSync } from 'node:child_process';
import { existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const media = join(here, 'media');
const original = join(media, 'original.mp4');
const ffmpeg = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'].find(existsSync);
if (!ffmpeg) throw new Error('ffmpeg not found');

const run = (args) => spawnSync(ffmpeg, ['-hide_banner', '-nostdin', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });

const variants = [
  { name: 'vt-2M', v: ['-c:v', 'h264_videotoolbox', '-b:v', '2M', '-maxrate', '3M'] },
  { name: 'vt-3M', v: ['-c:v', 'h264_videotoolbox', '-b:v', '3M', '-maxrate', '4.5M'] },
  { name: 'vt-4M', v: ['-c:v', 'h264_videotoolbox', '-b:v', '4M', '-maxrate', '6M'] },
  { name: 'x264-3M', v: ['-c:v', 'libx264', '-preset', 'veryfast', '-b:v', '3M', '-maxrate', '4.5M', '-bufsize', '6M'] },
];
const common = (v) => [
  '-y', '-i', original, '-vf', "scale=-2:'min(1080,ih)'", ...v,
  '-pix_fmt', 'yuv420p', '-g', '60', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
];

const mode = process.argv[2] || 'run';
if (mode === 'probe') {
  const enc = run(['-encoders']).stdout.split('\n').filter((l) => /h264|hevc/.test(l));
  console.log(ffmpeg, '\n' + enc.join('\n'));
  console.log(run(['-i', original]).stderr.split('\n').filter((l) => /Duration|Stream/.test(l)).join('\n'));
} else if (mode === 'run') {
  const results = [{ name: 'original', bytes: statSync(original).size, seconds: 0 }];
  for (const { name, v } of variants) {
    const out = join(media, `${name}.mp4`);
    const t0 = Date.now();
    const r = run([...common(v), out]);
    if (r.status !== 0) { console.log(name, 'failed', r.stderr.slice(-800)); continue; }
    results.push({ name, bytes: statSync(out).size, seconds: (Date.now() - t0) / 1000 });
    console.log(JSON.stringify(results.at(-1)));
  }
  writeFileSync(join(media, 'results.json'), JSON.stringify(results, null, 2));
} else if (mode === 'remux') {
  // The original as the share Worker serves it: same bytes, index first.
  const r = run(['-y', '-i', original, '-c', 'copy', '-movflags', '+faststart', join(media, 'original-fs.mp4')]);
  console.log(r.status === 0 ? 'ok' : r.stderr.slice(-800));
} else if (mode === 'frames') {
  // Timestamps chosen to land on screen-share text; pass more as args.
  const times = process.argv.slice(3).length ? process.argv.slice(3) : ['300', '900'];
  mkdirSync(join(media, 'frames'), { recursive: true });
  for (const name of ['original', ...variants.map((x) => x.name)]) {
    for (const t of times) {
      const out = join(media, 'frames', `${name}-${t}.png`);
      const r = run(['-y', '-ss', t, '-i', join(media, `${name}.mp4`), '-frames:v', '1', '-vf', "scale=-2:'min(1080,ih)'", out]);
      console.log(name, t, r.status === 0 ? 'ok' : r.stderr.slice(-300));
    }
  }
}
