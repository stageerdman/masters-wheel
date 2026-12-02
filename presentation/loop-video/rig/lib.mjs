// Shared helpers for the loop-video capture rig.
// Opens the real app (next dev on BASE) in Chromium with the Tauri mock and a
// fixture file system for one storyboard stage.
import { chromium } from "playwright";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { buildVfs } from "./fixtures.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const BASE = process.env.BASE || "http://localhost:3599"; // not 127.0.0.1: next dev blocks that origin
export const SHOTS = path.join(here, "..", "build", "shots");
fs.mkdirSync(SHOTS, { recursive: true });

const HIDE_DEV_CSS = `
  nextjs-portal, [data-nextjs-toast], [data-next-badge-root] { display: none !important; }
  :root { --construction-outlines: 0 !important; }
  * { caret-color: transparent; }
`;

let browser;
export async function launch() {
  browser ??= await chromium.launch();
  return browser;
}

export async function openStage(stage, route = "/", opts = {}) {
  const b = await launch();
  const context = await b.newContext({
    viewport: { width: opts.w ?? 1440, height: opts.h ?? 810 },
    deviceScaleFactor: opts.scale ?? 2,
    locale: "en-US",
    timezoneId: "Europe/Prague",
    colorScheme: "light",
  });
  const seed = opts.vfs ?? buildVfs(stage);
  await context.addInitScript(`window.__VFS_SEED__ = ${JSON.stringify(seed)};`);
  if (opts.init) await context.addInitScript(opts.init);
  await context.addInitScript({ path: path.join(here, "tauri-mock.js") });
  const video = path.join(here, "..", "build", "call.mp4");
  await context.route("http://127.0.0.1:47821/**", async (r) => {
    if (fs.existsSync(video)) {
      await r.fulfill({ path: video, contentType: "video/mp4" });
    } else await r.fulfill({ status: 404, body: "" });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("[pageerror]", e.message));
  await page.clock.install({ time: new Date("2026-12-02T10:00:00+01:00") });
  await page.goto(BASE + route, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: HIDE_DEV_CSS });
  await page.waitForTimeout(600);
  return { page, context };
}

export async function shot(page, name) {
  const file = path.join(SHOTS, name + ".png");
  await page.screenshot({ path: file });
  console.log("shot", file);
  return file;
}

export async function mockLog(page) {
  return page.evaluate(() => (window.__MOCK_LOG__ || []).slice(0, 40));
}

export async function done() {
  await browser?.close();
}
