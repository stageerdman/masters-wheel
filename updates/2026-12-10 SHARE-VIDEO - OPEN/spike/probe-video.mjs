// Probes a live share page's video: the redirect, the stream's content type,
// and its tracks (walks the QuickTime/MP4 atoms with Range reads, then lists
// each track's handler and sample-entry codec).
// node probe-video.mjs <page-id>
const id = process.argv[2];
const base = `https://mw.erdman.xyz/page/${id}`;

const hop = await fetch(`${base}/video`, { redirect: "manual" });
const target = hop.headers.get("location");
console.log("video", hop.status, target ? "-> OneDrive" : "");
if (!target) process.exit(1);

async function range(start, end) {
  const res = await fetch(target, { headers: { Range: `bytes=${start}-${end}` } });
  if (res.status !== 206) throw new Error(`range ${start}-${end}: ${res.status}`);
  return { type: res.headers.get("content-type"), total: Number(res.headers.get("content-range").split("/")[1]), buf: Buffer.from(await res.arrayBuffer()) };
}

function atomAt(buf, at) {
  let size = buf.readUInt32BE(at);
  const type = buf.toString("latin1", at + 4, at + 8);
  let header = 8;
  if (size === 1) { size = Number(buf.readBigUInt64BE(at + 8)); header = 16; }
  return { size, type, header };
}

const first = await range(0, 15);
console.log("content-type", first.type, "size", first.total);
const top = [];
for (let at = 0; at < first.total;) {
  const { buf } = await range(at, at + 15);
  const atom = atomAt(buf, 0);
  top.push({ ...atom, at });
  if (atom.size === 0) break;
  at += atom.size;
}
console.log("top-level", top.map((a) => `${a.type}@${a.at}(${a.size})`).join(" "));

const moov = top.find((a) => a.type === "moov");
const { buf } = await range(moov.at, moov.at + moov.size - 1);
const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "stbl"]);
function walk(start, end, out, track) {
  for (let at = start; at < end;) {
    const atom = atomAt(buf, at);
    if (atom.type === "trak") { track = {}; out.push(track); }
    if (atom.type === "tkhd") {
      const v = buf[at + 8];
      const off = at + 8 + (v === 1 ? 84 : 72) + 4;
      track.width = buf.readUInt32BE(off) / 65536;
      track.height = buf.readUInt32BE(off + 4) / 65536;
    }
    if (atom.type === "hdlr") track.handler = buf.toString("latin1", at + 16, at + 20);
    if (atom.type === "stsd") track.codec = buf.toString("latin1", at + 20, at + 24);
    if (CONTAINERS.has(atom.type)) walk(at + atom.header, at + atom.size, out, track);
    at += atom.size;
  }
}
const tracks = [];
walk(0, buf.length, tracks);
console.log("tracks", tracks);
