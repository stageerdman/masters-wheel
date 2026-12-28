// What does OneDrive answer once a handed-out download URL is no longer valid?
// Breaks the tempauth of a fresh URL (we can't wait an hour) and reads a range.
// node expired-url.mjs <page-id>
const id = process.argv[2];
const hop = await fetch(`https://mw.erdman.xyz/page/${id}/video`, { redirect: "manual" });
const url = new URL(hop.headers.get("location"));
const auth = url.searchParams.get("tempauth");
url.searchParams.set("tempauth", auth.slice(0, -6) + "AAAAAA");
const res = await fetch(url, { headers: { Range: "bytes=1000-2000" } });
console.log("broken tempauth:", res.status, res.headers.get("content-type"), (await res.text()).slice(0, 200));
