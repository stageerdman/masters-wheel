// Time to first byte for small reads inside the index (served by the Worker
// from memory or the edge cache) vs in the media (a OneDrive round trip).
// node prefix-ttfb.mjs <page-id> [rounds]
const [id, rounds = "8"] = process.argv.slice(2);
const url = `https://mw.erdman.xyz/page/${id}/video`;

async function ttfb(start) {
  const t = performance.now();
  const res = await fetch(url, { headers: { Range: `bytes=${start}-${start + 1023}` } });
  const first = performance.now() - t;
  await res.arrayBuffer();
  return `${Math.round(first)}`;
}

for (const [label, at] of [["index", 4_128_768], ["media", 1_000_000_000]]) {
  const times = [];
  for (let i = 0; i < Number(rounds); i++) times.push(await ttfb(at + i * 4096));
  console.log(`${label}: ${times.join(", ")} ms`);
}
