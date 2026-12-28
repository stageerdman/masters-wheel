// Downloads the real 27-min call (via the share Worker) into spike/media/.
// Resumes a partial file with a Range request. Usage: node fetch.mjs
import { createWriteStream, mkdirSync, existsSync, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_ = 'https://mw.erdman.xyz/page/UU4g0UO4xcGsO5vFKAhouw/download';
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'media', 'original.mp4');
mkdirSync(dirname(out), { recursive: true });

const have = () => (existsSync(out) ? statSync(out).size : 0);
const t0 = Date.now();
for (let attempt = 1; attempt <= 20; attempt++) {
  const from = have();
  const res = await fetch(URL_, { headers: from ? { Range: `bytes=${from}-` } : {} });
  if (res.status === 416) break; // nothing left to fetch
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  const total = Number((res.headers.get('content-range') || '').split('/')[1] || res.headers.get('content-length'));
  if (from && total && from >= total) break;
  const append = res.status === 206;
  console.log(`attempt ${attempt}: from ${append ? from : 0} of ${total}`);
  try {
    await pipeline(Readable.fromWeb(res.body), createWriteStream(out, { flags: append ? 'a' : 'w' }));
    if (!total || have() >= total) break;
  } catch (err) {
    console.log(`attempt ${attempt} broke at ${have()}: ${err.message}`);
  }
}
console.log('bytes', have(), 'seconds', (Date.now() - t0) / 1000);
