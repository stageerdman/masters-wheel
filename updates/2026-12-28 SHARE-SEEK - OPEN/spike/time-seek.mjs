// Times what a browser seek costs on a live share page: the Worker's 302,
// then a small Range read at the start, middle and end of the OneDrive file.
// Also reports when the handed-out download URL stops working (its tempauth
// expiry), without printing the URL itself.
// node time-seek.mjs <page-id> [rounds]
const [id, roundsArg = "3"] = process.argv.slice(2);
const base = `https://mw.erdman.xyz/page/${id}`;
const ms = (t) => `${Math.round(performance.now() - t)} ms`;

async function hop() {
  const t = performance.now();
  const res = await fetch(`${base}/video`, { redirect: "manual" });
  return { status: res.status, location: res.headers.get("location"), took: ms(t), cache: res.headers.get("cache-control") };
}

async function rangeAt(url, start, len = 65536) {
  const t = performance.now();
  const res = await fetch(url, { headers: { Range: `bytes=${start}-${start + len - 1}` } });
  const ttfb = ms(t);
  const body = await res.arrayBuffer();
  return { status: res.status, ttfb, total: ms(t), bytes: body.byteLength, range: res.headers.get("content-range"), ranges: res.headers.get("accept-ranges") };
}

function expiryOf(url) {
  const auth = new URL(url).searchParams.get("tempauth");
  if (!auth) return "no tempauth param";
  const payload = auth.startsWith("v1e.") ? auth.slice(4).split(".")[0] : auth.split(".")[1];
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
    return `expires in ${Math.round((claims.exp * 1000 - Date.now()) / 60000)} min`;
  } catch {
    return "tempauth not a readable JWT";
  }
}

for (let round = 1; round <= Number(roundsArg); round++) {
  const h = await hop();
  console.log(`round ${round}: 302 ${h.status} in ${h.took} cache-control=${h.cache}`);
  if (!h.location) process.exit(1);
  if (round === 1) console.log("  download url", expiryOf(h.location));
  const size = Number((await rangeAt(h.location, 0, 16)).range.split("/")[1]);
  for (const [label, at] of [["start", 0], ["middle", Math.floor(size / 2)], ["end", size - 70000]]) {
    const r = await rangeAt(h.location, at);
    console.log(`  ${label.padEnd(6)} ${r.status} ttfb ${r.ttfb} total ${r.total} ${r.bytes} B accept-ranges=${r.ranges}`);
  }
}
