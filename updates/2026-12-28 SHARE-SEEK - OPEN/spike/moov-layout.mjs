// Lists a shared video's top-level boxes (ftyp, mdat, moov...) through the
// live Worker, and times reading the whole moov in one Range request — the
// floor for "index first" (faststart) playback on this connection.
// node moov-layout.mjs <page-id>
const [id] = process.argv.slice(2);
const url = `https://mw.erdman.xyz/page/${id}/video`;

async function read(start, end) {
  const res = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } });
  return { total: Number(res.headers.get("content-range").split("/")[1]), bytes: new Uint8Array(await res.arrayBuffer()) };
}

const { total } = await read(0, 15);
let at = 0;
const boxes = [];
while (at < total) {
  const { bytes } = await read(at, at + 15);
  const view = new DataView(bytes.buffer);
  let size = view.getUint32(0);
  const type = String.fromCharCode(...bytes.slice(4, 8));
  if (size === 1) size = Number(view.getBigUint64(8));
  if (size === 0) size = total - at;
  boxes.push({ type, at, size });
  at += size;
}
console.log(`file ${total} B:`, boxes.map((b) => `${b.type}@${b.at} (${b.size} B)`).join(", "));
const moov = boxes.find((b) => b.type === "moov");
const t = performance.now();
await read(moov.at, moov.at + moov.size - 1);
console.log(`moov ${(moov.size / 1e6).toFixed(1)} MB in one read: ${Math.round(performance.now() - t)} ms`);
