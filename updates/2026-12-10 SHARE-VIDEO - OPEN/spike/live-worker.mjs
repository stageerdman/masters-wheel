// Live check of the deployed Worker with a real OneDrive link:
//   node "updates/2026-12-10 SHARE-VIDEO - OPEN/spike/live-worker.mjs" <create|check|delete> [link url | page id]
// Reads the publish key from the app data folder; never prints it.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";

const BASE = "https://mw.erdman.xyz";
const key = readFileSync(`${homedir()}/Library/Application Support/com.erdman.masterswheel/sharing/publish-key`, "utf8").trim();
const [action, arg] = process.argv.slice(2);
const auth = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };

if (action === "create") {
  const snapshot = { version: 1, publishedAt: new Date().toISOString(), files: { meta: JSON.stringify({ title: "Live check", date: "2026-12-10" }) }, criteria: null, video: { fileName: "hero.mov", size: 1 } };
  const res = await fetch(`${BASE}/api/pages`, { method: "POST", headers: auth, body: JSON.stringify({ snapshot, linkUrl: arg }) });
  console.log("create", res.status, await res.text());
} else if (action === "check") {
  for (const path of [`/page/${arg}`, `/api/pages/${arg}`, `/page/${arg}/video`, `/page/${arg}/download`]) {
    const res = await fetch(BASE + path, { redirect: "manual" });
    console.log(path, res.status, (res.headers.get("location") ?? "").slice(0, 90));
    if (res.status === 302) {
      const media = await fetch(res.headers.get("location"), { headers: { Range: "bytes=0-1023" } });
      console.log("  range", media.status, media.headers.get("content-type"), media.headers.get("content-range"), "disposition:", media.headers.get("content-disposition"));
      await media.arrayBuffer();
    }
  }
} else if (action === "delete") {
  const res = await fetch(`${BASE}/api/pages/${arg}`, { method: "DELETE", headers: auth });
  console.log("delete", res.status);
}
