// Pure MP4/QuickTime box work for the faststart view (faststart.js): find
// where the media data sits, and rewrite the moov index so it can be served
// in front of that data. No I/O here.

const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "stbl", "edts", "dinf"]);
const MAX_U32 = 0xffffffff;

// { type, at, size, header } for each box in `bytes`, offsets relative to
// `base`. Stops at the first box whose header doesn't fit.
export function boxes(bytes, base = 0) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const found = [];
  let at = 0;
  while (at + 8 <= bytes.length) {
    let size = view.getUint32(at);
    let header = 8;
    if (size === 1) {
      if (at + 16 > bytes.length) break;
      size = Number(view.getBigUint64(at + 8));
      header = 16;
    }
    if (size === 0) size = Infinity;
    if (size < header) break;
    found.push({ type: String.fromCharCode(...bytes.subarray(at + 4, at + 8)), at: base + at, size, header });
    at += size;
  }
  return found;
}

// Where the first mdat starts and ends, read from the file's first bytes.
// null if moov comes first (already faststart) or the head is too short.
export function locateMdat(head) {
  for (const box of boxes(head)) {
    if (box.type === "moov") return null;
    if (box.type === "mdat") return Number.isFinite(box.size) ? { start: box.at, end: box.at + box.size } : null;
  }
  return null;
}

// A copy of `moov` with every chunk offset moved by `delta`, or null when
// that can't be done in place (an offset would overflow its 32-bit field).
export function shiftChunkOffsets(moov, delta) {
  const copy = moov.slice();
  return shiftIn(copy, 0, copy.length, delta) ? copy : null;
}

function shiftIn(bytes, start, end, delta) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (const box of boxes(bytes.subarray(start, end), start)) {
    const boxEnd = Math.min(box.at + box.size, end);
    const body = box.at + box.header;
    if (CONTAINERS.has(box.type) && !shiftIn(bytes, body, boxEnd, delta)) return false;
    if (box.type === "stco" && !shiftTable(view, body, 4, delta)) return false;
    if (box.type === "co64") shiftTable(view, body, 8, delta);
  }
  return true;
}

// Full box: 4 bytes version/flags, 4 bytes count, then `width`-byte offsets.
function shiftTable(view, body, width, delta) {
  const count = view.getUint32(body + 4);
  for (let i = 0, at = body + 8; i < count; i++, at += width) {
    if (width === 8) {
      view.setBigUint64(at, view.getBigUint64(at) + BigInt(delta));
      continue;
    }
    const moved = view.getUint32(at) + delta;
    if (moved > MAX_U32) return false;
    view.setUint32(at, moved);
  }
  return true;
}

// The faststart layout of a file whose moov is its last box:
//   [head before mdat][moov, offsets shifted][mdat .. moov start]
// `prefix` holds the first two parts; the rest is the original file moved
// by moov's size. null if the file isn't laid out that way.
export function faststartPlan(head, tail, total) {
  const mdat = locateMdat(head);
  if (!mdat || total - mdat.end !== tail.length) return null;
  const [moov, ...rest] = boxes(tail, mdat.end);
  if (!moov || moov.type !== "moov" || moov.size !== tail.length || rest.length) return null;
  const patched = shiftChunkOffsets(tail, tail.length);
  if (!patched) return null;
  const prefix = new Uint8Array(mdat.start + patched.length);
  prefix.set(head.subarray(0, mdat.start));
  prefix.set(patched, mdat.start);
  return { total, mdatStart: mdat.start, prefix };
}

// Splits a byte range of the faststart view into what comes from the
// prefix and what comes from the original file.
export function mapRange(plan, start, end) {
  const split = plan.prefix.length;
  const fromPrefix = start < split ? [start, Math.min(end + 1, split)] : null;
  const fileStart = Math.max(start, split) - split + plan.mdatStart;
  const fromFile = end >= split ? [fileStart, end - split + plan.mdatStart] : null;
  return { fromPrefix, fromFile };
}

// "bytes=a-b" / "bytes=a-" / "bytes=-n" -> [start, end], null when there's no
// usable single range, "unsatisfiable" past the end.
export function parseRange(header, total) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? "");
  if (!match || (match[1] === "" && match[2] === "")) return null;
  let start;
  let end;
  if (match[1] === "") {
    start = Math.max(0, total - Number(match[2]));
    end = total - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === "" ? total - 1 : Math.min(Number(match[2]), total - 1);
  }
  if (start >= total || start > end) return "unsatisfiable";
  return [start, end];
}
