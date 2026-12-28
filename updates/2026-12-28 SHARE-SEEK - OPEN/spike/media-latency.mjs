// One small media read: OneDrive direct (the Download URL) vs through the
// Worker's /video, interleaved, at random points in the media data.
// node media-latency.mjs <page-id> [rounds]
const [id, rounds = "8"] = process.argv.slice(2);
const base = `https://mw.erdman.xyz/page/${id}`;
const direct = (await fetch(`${base}/download`, { redirect: "manual" })).headers.get("location");

async function read(url, start) {
  const t = performance.now();
  const res = await fetch(url, { headers: { Range: `bytes=${start}-${start + 65535}` } });
  await res.arrayBuffer();
  return Math.round(performance.now() - t);
}

const size = Number((await fetch(`${base}/video`, { headers: { Range: "bytes=0-0" } })).headers.get("content-range").split("/")[1]);
const viaWorker = [];
const toOneDrive = [];
for (let i = 0; i < Number(rounds); i++) {
  const at = Math.floor(size * (0.2 + 0.7 * Math.random()));
  toOneDrive.push(await read(direct, at));
  viaWorker.push(await read(`${base}/video`, at));
}
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
console.log(`direct:  ${toOneDrive.join(", ")} ms (median ${median(toOneDrive)})`);
console.log(`worker:  ${viaWorker.join(", ")} ms (median ${median(viaWorker)})`);
