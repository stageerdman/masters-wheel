// Phase 0 spike: can a client with NO Microsoft session turn an anonymous
// OneDrive view link into a playable, seekable video URL?
//   node "updates/2026-12-10 SHARE-VIDEO - OPEN/spike/resolve.mjs" <link url>
// Prints each option's outcome. No cookies, no tokens.

const link = process.argv[2];
if (!link) throw new Error("usage: resolve.mjs <link url>");

const shareId = "u!" + Buffer.from(link).toString("base64url");

async function probe(name, url, init = {}) {
  try {
    const res = await fetch(url, { redirect: "manual", ...init });
    const location = res.headers.get("location");
    const body = location ? "" : (await res.text()).slice(0, 300);
    console.log(`\n[${name}] ${res.status} ${location ? "-> " + location.slice(0, 160) : ""}\n${body}`);
    return { res, location, body };
  } catch (e) {
    console.log(`\n[${name}] failed: ${e.message}`);
    return {};
  }
}

async function rangeCheck(name, url) {
  const res = await fetch(url, { headers: { Range: "bytes=0-1023" } });
  console.log(`[${name} range] ${res.status} type=${res.headers.get("content-type")} range=${res.headers.get("content-range")} cors=${res.headers.get("access-control-allow-origin")}`);
  await res.arrayBuffer();
}

await probe("graph shares", `https://graph.microsoft.com/v1.0/shares/${shareId}/driveItem`);
await probe("api.onedrive.com shares", `https://api.onedrive.com/v1.0/shares/${shareId}/root`);
await probe("link download=1", link + (link.includes("?") ? "&" : "?") + "download=1");

// Option D: the anonymous "badger" token OneDrive's own web viewer uses.
const tokenRes = await fetch("https://api-badgerp.svc.ms/v1.0/token", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ appId: "5cbed6ac-a083-4e14-b191-b4ba07653de2" }),
});
const tokenJson = await tokenRes.json().catch(() => ({}));
console.log(`\n[badger token] ${tokenRes.status} expires=${tokenJson.expiryTimeUtc}`);
if (tokenJson.token) {
  const { body } = await probe(
    "badger driveItem",
    `https://my.microsoftpersonalcontent.com/_api/v2.0/shares/${shareId}/driveitem?$select=id,name,size,@content.downloadUrl`,
    { headers: { Authorization: `Badger ${tokenJson.token}`, Prefer: "autoredeem" } },
  );
  try {
    const item = JSON.parse(body.length === 300 ? "" : body);
    const url = item["@content.downloadUrl"];
    console.log(`downloadUrl: ${url ? url.slice(0, 120) + "…" : "none"}`);
    if (url) await rangeCheck("badger downloadUrl", url);
  } catch {
    const res = await fetch(
      `https://my.microsoftpersonalcontent.com/_api/v2.0/shares/${shareId}/driveitem?$select=id,name,size,@content.downloadUrl`,
      { headers: { Authorization: `Badger ${tokenJson.token}`, Prefer: "autoredeem" } },
    );
    const item = await res.json();
    const url = item["@content.downloadUrl"];
    console.log(`name=${item.name} size=${item.size} downloadUrl: ${url ? url.slice(0, 120) + "…" : "none"}`);
    if (url) await rangeCheck("badger downloadUrl", url);
  }
}
