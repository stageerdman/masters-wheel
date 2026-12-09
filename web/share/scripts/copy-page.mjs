// After `next build`: copies only the share page (share.html) and the
// static chunks into web/share/public/, so the rest of the app UI is never
// uploaded to mw.erdman.xyz.
import { cpSync, existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const out = `${root}out`;
const publicDir = `${root}web/share/public`;

if (!existsSync(`${out}/share.html`)) throw new Error("out/share.html is missing: run `next build` first");
rmSync(publicDir, { recursive: true, force: true });
cpSync(`${out}/share.html`, `${publicDir}/share.html`);
cpSync(`${out}/_next/static`, `${publicDir}/_next/static`, { recursive: true });
console.log("share page copied to web/share/public");
