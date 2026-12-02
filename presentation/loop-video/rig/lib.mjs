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
  ::-webkit-scrollbar { display: none; }
  * { scrollbar-width: none; }
  /* ActionIsland.tsx never applies its own .button class (app bug), so the
     browser's default grey button chrome shows behind SC / ⚔ / ✓. Apply the
     style ActionIsland.styles.module.css defines for .button. */
  [class*="ActionIsland-styles-module"][class*="Button"] {
    background: transparent !important; border: none !important;
    font-size: var(--text-size-heading) !important; font-weight: 700 !important; line-height: 1 !important;
  }
`;

let browser;
export async function launch() {
  browser ??= await chromium.launch();
  return browser;
}

export async function openStage(stage, route = "/", opts = {}) {
  const b = await launch();
  const context = await b.newContext({
    // v2 (STORYBOARD §3): night mode, 1280x720 CSS at 3x = a 3840x2160 still.
    viewport: { width: opts.w ?? 1280, height: opts.h ?? 720 },
    deviceScaleFactor: opts.scale ?? 3,
    locale: "en-US",
    timezoneId: "Europe/Prague",
    colorScheme: "dark",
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
  // Same phase in every still: loops (ring icon, shimmer) held at 0,
  // transitions finished. Animations a shot seeked itself stay as set.
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      if (a.playState === "paused") continue;
      if (a instanceof CSSTransition) a.finish();
      else { a.pause(); a.currentTime = 0; }
    }
  });
  await page.screenshot({ path: file });
  console.log("shot", name);
  return file;
}

// Element boxes (CSS px of the 1280x720 viewport) for the compositor's
// cursor and zoom targets, collected into build/boxes.json.
const BOXES = path.join(here, "..", "build", "boxes.json");
export async function box(page, name, locator) {
  const b = await locator.boundingBox();
  const all = fs.existsSync(BOXES) ? JSON.parse(fs.readFileSync(BOXES, "utf8")) : {};
  all[name] = b && { x: b.x, y: b.y, w: b.width, h: b.height, cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
  fs.writeFileSync(BOXES, JSON.stringify(all, null, 1));
  console.log("box", name, all[name]);
  return all[name];
}

// Freeze every running CSS animation/transition at `ms` (deterministic
// frames of the app's own motion).
export async function seekAnimations(page, ms, selector = "*") {
  await page.evaluate(([ms, selector]) => {
    for (const a of document.getAnimations()) {
      const t = a.effect?.target;
      if (!t || !t.matches(selector)) continue;
      a.pause();
      a.currentTime = ms;
    }
  }, [ms, selector]);
}

export async function mockLog(page) {
  return page.evaluate(() => (window.__MOCK_LOG__ || []).slice(0, 40));
}

export async function done() {
  await browser?.close();
}
