// Design check: the real app (next dev on BASE) and the prototype file,
// same dummy data, same mock, same clicks, same viewport. Saves both
// screenshots per screen plus a diff image, and prints how many pixels differ.
//
//   npx next dev -p 3599   (in another shell)
//   node presentation/prototype/compare.mjs
//
// Output in presentation/prototype/.compare/ (not committed).
import { chromium } from "playwright";
import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "../..");
const BASE = process.env.BASE || "http://localhost:3599";
const FILE = pathToFileURL(path.join(here, "masters-wheel-prototype.html")).href;
const OUT = path.join(here, ".compare");
fs.mkdirSync(OUT, { recursive: true });

// The prototype's own environment (seed + Tauri mock + canned AI), bundled
// alone so the real app runs on exactly the same data and mock.
const env = await esbuild.build({
  stdin: {
    contents: `import "./runtime/boot"; import "../loop-video/rig/tauri-mock.js"; import "./runtime/ai";`,
    resolveDir: here,
    loader: "ts",
  },
  bundle: true,
  write: false,
  format: "iife",
  absWorkingDir: ROOT,
});
const ENV_JS = fs.readFileSync(path.join(here, "dummy-data.js"), "utf8") + "\n" + env.outputFiles[0].text;

const HIDE_DEV = `nextjs-portal,[data-nextjs-toast],[data-next-badge-root]{display:none!important}`;
// Video content isn't design: next dev has no media server (empty player),
// the prototype plays its fake call. The player's box still counts.
const FREEZE = `*,*::before,*::after{caret-color:transparent!important}video{visibility:hidden!important}`;

const SCREENS = [
  { name: "01-main-menu", route: "/" },
  { name: "02-calls-list", route: "/performance-review" },
  {
    name: "03-scorecard-finding",
    route: "/performance-review",
    steps: async (p) => {
      // Marta's call starts unscored (live demo), so use a seeded call.
      await p.getByText("Jonas Weber — Intro call", { exact: true }).first().click();
      await p.getByRole("button", { name: /^Close/ }).click();
      await p.getByText("You left with a booked date, even if it's a late one.").waitFor();
    },
  },
  {
    name: "04-victory-wall",
    route: "/performance-review",
    steps: async (p) => {
      await p.getByText("Jonas Weber — Intro call", { exact: true }).first().click();
      await p.getByRole("button", { name: "Victory Wall" }).click();
      await p.getByText("Then let's put the eighth of January in the calendar.").first().waitFor();
    },
  },
  {
    name: "05-transcript",
    route: "/performance-review",
    steps: async (p) => {
      await p.getByText("Marta Kovac — Discovery call", { exact: true }).first().click();
      await p.getByRole("button", { name: "Client Card" }).click();
      await p.getByRole("button", { name: "Transcript" }).click();
      await p.getByText("Doubled. So what broke first when you grew that fast?").first().waitFor();
    },
  },
  { name: "06-training", route: "/training" },
  {
    name: "07-second-chance",
    route: "/training",
    steps: async (p) => {
      await p.getByText("Close drill — Marta Kovac").first().click();
      await p.getByText("Put that way, it's cheaper than waiting.").first().waitFor();
    },
  },
  {
    name: "08-coach",
    route: "/chat",
    steps: async (p) => {
      await p.getByText("Before Jonas", { exact: true }).first().click();
      await p.getByText("Am I ready for Jonas?").first().waitFor();
    },
  },
  { name: "09-agents", route: "/agents" },
  { name: "10-settings", route: "/settings" },
];

const VIEWPORTS = [
  { tag: "laptop", viewport: { width: 1440, height: 900 }, extra: {} },
  { tag: "phone", viewport: { width: 390, height: 844 }, extra: { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
];

async function capture(browser, kind, screen, vp) {
  const context = await browser.newContext({ viewport: vp.viewport, ...vp.extra, locale: "en-US", timezoneId: "Europe/Prague" });
  if (kind === "app") await context.addInitScript(ENV_JS);
  // The real app is a Mac desktop app with no phone layout; the prototype shows
  // that desktop layout scaled to fit a phone (meta viewport width=1280). Give
  // the app the same viewport so the phone comparison is like for like.
  if (kind === "app" && vp.extra.isMobile) {
    await context.addInitScript(`new MutationObserver(() => {
      for (const m of document.querySelectorAll('meta[name="viewport"]')) if (m.content !== "width=1280") m.content = "width=1280";
    }).observe(document, { childList: true, subtree: true, attributes: true });`);
  }
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.install({ time: new Date("2026-12-02T10:00:00+01:00") });
  const url = kind === "app" ? BASE + screen.route : FILE + "#" + screen.route;
  await page.goto(url, { waitUntil: kind === "app" ? "networkidle" : "load" });
  await page.addStyleTag({ content: HIDE_DEV + FREEZE });
  await page.waitForTimeout(1200);
  if (screen.steps) await screen.steps(page);
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      if (a instanceof CSSTransition) a.finish();
      else { a.pause(); a.currentTime = 0; }
    }
  });
  const file = path.join(OUT, `${screen.name}_${vp.tag}_${kind}.png`);
  const buf = await page.screenshot({ path: file });
  const meta = await page.evaluate(() => ({
    w: document.documentElement.clientWidth,
    font: getComputedStyle(document.body).fontFamily,
    fontsReady: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family + " " + f.weight),
  }));
  await context.close();
  return { buf, errors, meta };
}

// Pixel diff in the browser (canvas), so no extra dependency.
async function diff(browser, a, b, out) {
  const page = await browser.newPage();
  const res = await page.evaluate(async ([a, b]) => {
    const load = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = src; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    const w = Math.max(ia.width, ib.width), h = Math.max(ia.height, ib.height);
    const c = (img) => { const cv = new OffscreenCanvas(w, h); const x = cv.getContext("2d"); x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h); };
    const da = c(ia), db = c(ib);
    const cv = new OffscreenCanvas(w, h), x = cv.getContext("2d"), o = x.createImageData(w, h);
    let n = 0;
    for (let i = 0; i < da.data.length; i += 4) {
      const d = Math.abs(da.data[i] - db.data[i]) + Math.abs(da.data[i + 1] - db.data[i + 1]) + Math.abs(da.data[i + 2] - db.data[i + 2]);
      const g = (da.data[i] + da.data[i + 1] + da.data[i + 2]) / 12;
      if (d > 24) { n++; o.data[i] = 255; o.data[i + 1] = 0; o.data[i + 2] = 60; o.data[i + 3] = 255; }
      else { o.data[i] = o.data[i + 1] = o.data[i + 2] = g; o.data[i + 3] = 255; }
    }
    x.putImageData(o, 0, 0);
    const blob = await cv.convertToBlob();
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = ""; for (const v of bytes) s += String.fromCharCode(v);
    return { n, total: w * h, png: btoa(s) };
  }, ["data:image/png;base64," + a.toString("base64"), "data:image/png;base64," + b.toString("base64")]);
  fs.writeFileSync(out, Buffer.from(res.png, "base64"));
  await page.close();
  return res;
}

const only = process.argv[2];
const browser = await chromium.launch();
const rows = [];
for (const vp of VIEWPORTS) {
  for (const screen of SCREENS) {
    if (only && !screen.name.includes(only)) continue;
    const app = await capture(browser, "app", screen, vp);
    const proto = await capture(browser, "proto", screen, vp);
    const d = await diff(browser, app.buf, proto.buf, path.join(OUT, `${screen.name}_${vp.tag}_diff.png`));
    const pct = ((100 * d.n) / d.total).toFixed(3);
    rows.push({ screen: screen.name, vp: vp.tag, pct, errors: [...app.errors.map((e) => "app: " + e), ...proto.errors.map((e) => "proto: " + e)] });
    console.log(`${screen.name.padEnd(22)} ${vp.tag.padEnd(7)} ${pct.padStart(7)}% differ  appW=${app.meta.w} protoW=${proto.meta.w}`, app.errors.length || proto.errors.length ? rows.at(-1).errors : "");
  }
}
await browser.close();
fs.writeFileSync(path.join(OUT, "result.json"), JSON.stringify(rows, null, 1));
