// Phase 6: how long a jump takes to play on a ~5 Mbit/s link, before and
// after the lighter copy. Every byte to the browser goes through one shared
// pacer, so all of the page's requests together get 5 Mbit/s, like a real
// link. WebKit (it plays H.264, as Safari viewers do).
//
//   local <file.mp4>   serve a file from this Mac (index first) and time jumps
//   live <page-id>     time jumps on the real share page, through a pacing proxy
//
// PLAYWRIGHT_BROWSERS_PATH=0 node throttled-seek.mjs local media/vt-3M.mp4
// Env: MBIT (default 5), PORT (default 3599; local file server uses PORT+1).
import { createServer, request as httpRequest } from 'node:http';
import { connect } from 'node:net';
import { createReadStream, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { webkit } from 'playwright';

const MBIT = Number(process.env.MBIT || 5);
const PORT = Number(process.env.PORT || 3599);
const RATE = (MBIT * 1_000_000) / 8; // bytes per second, shared
const PIECE = 16 * 1024;

// One link: each piece waits for its slot, whatever connection it's on.
let nextFree = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function paced(chunk, write) {
  for (let at = 0; at < chunk.length; at += PIECE) {
    const piece = chunk.subarray(at, at + PIECE);
    const now = performance.now();
    const start = Math.max(now, nextFree);
    nextFree = start + (piece.length / RATE) * 1000;
    if (start > now) await sleep(start - now);
    if (!write(piece)) return false;
  }
  return true;
}

// Reads `source` and writes it paced into `sink`, one chunk at a time. A
// reader that stops reading holds up only itself, as with TCP.
async function pipePaced(source, sink) {
  source.pause();
  source.on('data', async (chunk) => {
    source.pause();
    const ok = await paced(chunk, (p) => !sink.destroyed && (sink.write(p), true));
    if (!ok) return source.destroy();
    if (sink.writableNeedDrain) await new Promise((r) => { sink.once('drain', r); sink.once('close', r); });
    if (sink.destroyed) source.destroy();
    else source.resume();
  });
  source.on('end', () => sink.end());
  source.on('error', () => sink.destroy());
  sink.on('close', () => source.destroy());
  source.resume();
}

function parseRange(header, size) {
  const m = /bytes=(\d*)-(\d*)/.exec(header || '');
  if (!m) return null;
  let start = m[1] === '' ? size - Number(m[2]) : Number(m[1]);
  let end = m[1] !== '' && m[2] !== '' ? Number(m[2]) : size - 1;
  return { start: Math.max(0, start), end: Math.min(end, size - 1) };
}

function fileServer(file) {
  const size = statSync(file).size;
  const page = `<!doctype html><video controls preload="auto" playsinline src="/video.mp4" style="width:960px"></video>`;
  return createServer((req, res) => {
    if (req.url !== '/video.mp4') return res.end(page);
    const range = parseRange(req.headers.range, size);
    const { start, end } = range ?? { start: 0, end: size - 1 };
    res.writeHead(range ? 206 : 200, {
      'content-type': 'video/mp4',
      'accept-ranges': 'bytes',
      'content-length': end - start + 1,
      ...(range && { 'content-range': `bytes ${start}-${end}/${size}` }),
    });
    pipePaced(createReadStream(file, { start, end }), res);
  });
}

// HTTPS goes through CONNECT; only the downstream (to the browser) is paced.
function pacingProxy() {
  const proxy = createServer((req, res) => {
    const up = httpRequest(req.url, { method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      pipePaced(r, res);
    });
    req.pipe(up);
  });
  proxy.on('connect', (req, client, head) => {
    const [host, port] = req.url.split(':');
    const server = connect(Number(port) || 443, host, () => {
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length) server.write(head);
      client.pipe(server);
      pipePaced(server, client);
    });
    server.on('error', () => client.destroy());
    client.on('error', () => server.destroy());
  });
  return proxy;
}

// Seconds from now until the video plays 0.5 s past where it landed.
const untilPlaying = (page) => page.evaluate(() => new Promise((done) => {
  const v = document.querySelector('video');
  const t0 = performance.now();
  let landed = null;
  const timer = setInterval(() => {
    if (landed === null && v.readyState >= 1 && !v.seeking) landed = v.currentTime;
    const s = (performance.now() - t0) / 1000;
    if ((landed !== null && v.currentTime > landed + 0.5 && !v.paused) || s > 120) {
      clearInterval(timer);
      done(s > 120 ? 'timeout' : s.toFixed(1));
    }
  }, 50);
}));

const jump = (page, seconds) => page.evaluate((t) => {
  const v = document.querySelector('video');
  v.currentTime = t;
  v.play();
}, seconds);

const buffered = (page) => page.evaluate(() => {
  const b = document.querySelector('video').buffered;
  return Array.from({ length: b.length }, (_, i) => `${Math.round(b.start(i))}-${Math.round(b.end(i))}`).join(' ');
});

async function measure(page, label) {
  const results = { label, mbit: MBIT };
  await page.locator('video').waitFor();
  await page.evaluate(() => { const v = document.querySelector('video'); v.muted = true; v.play(); });
  results.start = await untilPlaying(page);
  const duration = await page.evaluate(() => document.querySelector('video').duration);
  // Not loaded yet: far ahead of anything buffered.
  await jump(page, duration * 0.5);
  results.jumpNew50 = await untilPlaying(page);
  await sleep(8000); // let it buffer past the landing point
  await jump(page, duration * 0.8);
  results.jumpNew80 = await untilPlaying(page);
  await sleep(8000);
  // Already loaded: back to the start of what the 80 % jump buffered.
  results.buffered = await buffered(page);
  const back = await page.evaluate(() => {
    const v = document.querySelector('video');
    const b = v.buffered;
    for (let i = 0; i < b.length; i++) if (b.start(i) <= v.currentTime && v.currentTime <= b.end(i)) return b.start(i) + 1;
    return null;
  });
  if (back === null) results.jumpLoaded = 'nothing buffered';
  else {
    await jump(page, back);
    results.jumpLoaded = await untilPlaying(page);
  }
  console.log(JSON.stringify(results));
}

const [mode, target] = process.argv.slice(2);
const proxy = pacingProxy();
let server;
const launch = { proxy: { server: `http://127.0.0.1:${PORT}` } };
await new Promise((r) => proxy.listen(PORT, '127.0.0.1', r));
const browser = await webkit.launch(mode === 'live' ? launch : {});
const page = await browser.newPage();
try {
  if (mode === 'local') {
    server = fileServer(resolve(target));
    await new Promise((r) => server.listen(PORT + 1, '127.0.0.1', r));
    // WebKit holds "load" while the video preloads; the element is enough.
    await page.goto(`http://127.0.0.1:${PORT + 1}/`, { waitUntil: 'commit' });
    await measure(page, `local ${target}`);
  } else if (mode === 'live') {
    await page.goto(`https://mw.erdman.xyz/page/${target}`, { waitUntil: 'commit' });
    await measure(page, `live ${target}`);
  } else {
    throw new Error('usage: throttled-seek.mjs local <file> | live <page-id>');
  }
} finally {
  await browser.close();
  proxy.close();
  server?.close();
}
