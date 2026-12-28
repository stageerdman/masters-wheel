// Test helpers: tiny QuickTime files built box by box, laid out like the
// app's recordings (ftyp, wide, mdat, then moov at the end).
import { boxes } from "./mp4.js";

const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "stbl"]);

// A box around the given parts; a number part is that many zero bytes.
export function box(type, ...parts) {
  const bodies = parts.map((p) => (typeof p === "number" ? new Uint8Array(p) : p));
  const size = 8 + bodies.reduce((n, b) => n + b.length, 0);
  const out = new Uint8Array(size);
  new DataView(out.buffer).setUint32(0, size);
  out.set(new TextEncoder().encode(type), 4);
  let at = 8;
  for (const b of bodies) {
    out.set(b, at);
    at += b.length;
  }
  return out;
}

function table(type, offsets) {
  const width = type === "co64" ? 8 : 4;
  const body = new Uint8Array(8 + offsets.length * width);
  const view = new DataView(body.buffer);
  view.setUint32(4, offsets.length);
  offsets.forEach((o, i) => (width === 8 ? view.setBigUint64(8 + i * 8, BigInt(o)) : view.setUint32(8 + i * 4, o)));
  return box(type, body);
}

const track = (chunks) => box("trak", box("tkhd", 84), box("mdia", box("minf", box("stbl", box("stsd", 16), chunks))));

// Media bytes are i % 251 so any slice is checkable; offsets point into them.
export function quicktime({ stco = [36, 100, 500], co64 = [200, 900] } = {}) {
  const head = [box("ftyp", 12), box("wide")];
  const mdat = box("mdat", Uint8Array.from({ length: 1000 }, (_, i) => i % 251));
  const moov = box("moov", box("mvhd", 100), track(table("stco", stco)), track(table("co64", co64)));
  const file = new Uint8Array([...head[0], ...head[1], ...mdat, ...moov]);
  const mdatStart = head[0].length + head[1].length;
  return { file, moov, mdatStart, mdatEnd: mdatStart + mdat.length };
}

// Every entry of every `type` table (stco or co64) in a moov, in order.
export function chunkTable(bytes, type, start = 0, end = bytes.length) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const found = [];
  for (const b of boxes(bytes.subarray(start, end), start)) {
    const body = b.at + b.header;
    if (CONTAINERS.has(b.type)) found.push(...chunkTable(bytes, type, body, b.at + b.size));
    if (b.type !== type) continue;
    const count = view.getUint32(body + 4);
    for (let i = 0; i < count; i++) {
      found.push(type === "co64" ? Number(view.getBigUint64(body + 8 + i * 8)) : view.getUint32(body + 8 + i * 4));
    }
  }
  return found;
}
