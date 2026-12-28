// Downloads the real 27-min call (via the share Worker) into spike/media/.
// Usage: node fetch.mjs
import { createWriteStream, mkdirSync, existsSync, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'media', 'original.mp4');
mkdirSync(dirname(out), { recursive: true });
if (existsSync(out) && statSync(out).size > 2e9) {
  console.log('already have', statSync(out).size);
  process.exit(0);
}
const t0 = Date.now();
const res = await fetch('https://mw.erdman.xyz/page/UU4g0UO4xcGsO5vFKAhouw/download');
if (!res.ok) throw new Error(`download failed: ${res.status}`);
await pipeline(Readable.fromWeb(res.body), createWriteStream(out));
console.log('bytes', statSync(out).size, 'seconds', (Date.now() - t0) / 1000);
