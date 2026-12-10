// Screenshots Performance Review's header (cloud + Share icons) from the
// real app code, in WebKit (the engine of the Mac app's WKWebView), on the
// prototype's dummy data and Tauri mock (see presentation/prototype/compare.mjs).
// Used when macOS won't let us capture the screen of the running app.
//
//   npx next dev -p 3599   (in another shell)
//   node docs/share-page/shoot-header.mjs
//
// Writes docs/share-page/screenshots/app-header-share.png and app-page-share.png.
import { webkit } from "playwright";
import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "../..");
const PROTOTYPE = path.join(ROOT, "presentation/prototype");
const BASE = process.env.BASE || "http://localhost:3599";
const OUT = path.join(here, "screenshots");

const env = await esbuild.build({
  stdin: {
    contents: `import "./runtime/boot"; import "../loop-video/rig/tauri-mock.js"; import "./runtime/ai";`,
    resolveDir: PROTOTYPE,
    loader: "ts",
  },
  bundle: true,
  write: false,
  format: "iife",
  absWorkingDir: ROOT,
});
const ENV_JS = fs.readFileSync(path.join(PROTOTYPE, "dummy-data.js"), "utf8") + "\n" + env.outputFiles[0].text;
const HIDE_DEV = `nextjs-portal,[data-nextjs-toast],[data-next-badge-root]{display:none!important}`;

const browser = await webkit.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "en-US" });
await context.addInitScript(ENV_JS);
// The rig has no sharing commands: a never-shared review (state S1).
// Nor a storage engine: a connected OneDrive with every video safe, so the
// cloud icon shows (idle) beside Share.
await context.addInitScript(() => {
  const pending = { toCloud: 0, toCloudBytes: 0, toMac: 0, toMacBytes: 0, freeBytes: 1e11, enoughRoom: true, shortBytes: 0 };
  Object.assign(window.__MOCK_HANDLERS__, {
    storage_overview: () => ({
      mode: "backup", connected: true, account: "coach@example.com", disconnecting: false,
      online: true, signedIn: true, signInPending: false, revoked: false, cloudFull: false,
      uploadBytesLeft: 0, pending, videos: [],
    }),
    share_status: () => ({ state: "none", url: null, uploadPercent: null, offline: false, reason: null, linkBroken: false }),
    share_touch: () => null,
  });
});
const page = await context.newPage();
page.on("pageerror", (e) => console.error("shoot-header: page error:", e.message));
await page.goto(BASE + "/performance-review", { waitUntil: "networkidle" });
await page.addStyleTag({ content: HIDE_DEV });
const share = page.getByRole("button", { name: /share/i }).first();
await share.waitFor({ timeout: 20000 });
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT, "app-page-share.png") });
const header = page.locator("header").first();
await header.screenshot({ path: path.join(OUT, "app-header-share.png") });
console.log("shoot-header: Share button:", await share.getAttribute("aria-label"));
await browser.close();
