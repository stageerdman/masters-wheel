// Builds presentation/prototype/masters-wheel-prototype.html, plus an
// identical copy at presentation/site/try/ (so the site's "Try it yourself"
// link always loads): the real app's React elements, CSS modules and tokens
// bundled with esbuild into one self-contained file that opens straight
// from disk. Both copies are committed.
//
//   node presentation/prototype/build.mjs
//
// Only Next's routing/image APIs are swapped for small stand-ins
// (runtime/next-*.tsx, runtime/router.ts); native calls go through the
// capture rig's Tauri mock, seeded from dummy-data.js.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const OUT = path.join(HERE, "masters-wheel-prototype.html");
const SITE_COPY = path.join(ROOT, "presentation/site/try/masters-wheel-prototype.html");
const RUNTIME = path.join(HERE, "runtime");

const PUBLIC_IMAGES = {
  "/masters-wheel-logo.png": "image/png",
  "/main-menu-background.jpg": "image/jpeg",
  "/settings-background.webp": "image/webp",
};

async function dataUri(file, mime) {
  return `data:${mime};base64,${(await readFile(file)).toString("base64")}`;
}

// The one line in the app that does a full page load (goHome). Swapped
// for the in-file router; fails loudly if the app's code changes shape.
const HARD_NAV = "window.location.assign(href)";

// The call video URL (records/index.ts heroStreamUrl) points at the native
// media server. Swapped for a blob URL of the inlined fake call video
// (runtime/boot.ts); fails loudly if the app's code changes shape.
const HERO_URL = "return `http://127.0.0.1:${MEDIA_SERVER_PORT}/${encodeURIComponent(id)}/${encodeURIComponent(heroFileName)}`;";

// SPEC §1.1: real element -> realism wrapper. The wrapper itself imports
// the real element, so imports from the wrapper resolve normally.
const REALISM = path.join(RUNTIME, "realism");
const WRAPPERS = [
  { filter: /(^|\/)Scorecard\/Scorecard$/, wrapper: path.join(REALISM, "Scorecard.tsx") },
  { filter: /(^|\/)ScorecardRow\/ScorecardRow$/, wrapper: path.join(REALISM, "ScorecardRow.tsx") },
  { filter: /(^|\/)SpeakerTranscript\/SpeakerTranscript$/, wrapper: path.join(REALISM, "SpeakerTranscript.tsx") },
];

const prototypePlugin = {
  name: "prototype",
  setup(build) {
    for (const { filter, wrapper } of WRAPPERS) {
      build.onResolve({ filter }, (args) => (args.importer === wrapper ? undefined : { path: wrapper }));
    }
    build.onLoad({ filter: /src[\\/]lib[\\/]records[\\/]index\.ts$/ }, async (args) => {
      const text = await readFile(args.path, "utf8");
      if (!text.includes(HERO_URL)) throw new Error("records/index.ts heroStreamUrl changed shape; update build.mjs");
      return { contents: text.replace(HERO_URL, "return window.__PROTO_MEDIA__(id, heroFileName);"), loader: "ts" };
    });
    const shim = { "next/navigation": "next-navigation.ts", "next/link": "next-link.tsx", "next/image": "next-image.tsx" };
    build.onResolve({ filter: /^next\/(navigation|link|image)$/ }, (args) => ({ path: path.join(RUNTIME, shim[args.path]) }));
    build.onResolve({ filter: /^prototype-assets$/ }, () => ({ path: "prototype-assets", namespace: "prototype" }));
    build.onLoad({ filter: /.*/, namespace: "prototype" }, async () => {
      const assets = {};
      for (const [url, mime] of Object.entries(PUBLIC_IMAGES)) assets[url] = await dataUri(path.join(ROOT, "public", url), mime);
      return { contents: `export const ASSETS = ${JSON.stringify(assets)};`, loader: "js" };
    });
    build.onLoad({ filter: /AppHeader[\\/]AppHeader\.script\.ts$/ }, async (args) => {
      const text = await readFile(args.path, "utf8");
      if (!text.includes(HARD_NAV)) throw new Error(`AppHeader.script.ts no longer contains ${HARD_NAV}; update build.mjs`);
      return { contents: text.replace(HARD_NAV, "window.__PROTO_NAV__(href)"), loader: "ts" };
    });
    // Same fix as the capture rig (loop-video/rig/lib.mjs): ActionIsland.tsx never
    // applies its own .button class, so the SC / ⚔ / ✓ buttons get browser chrome.
    // Add it here; once the app applies it itself this does nothing.
    build.onLoad({ filter: /ActionIsland[\\/]ActionIsland\.tsx$/ }, async (args) => {
      const text = await readFile(args.path, "utf8");
      const fixed = text.includes("styles.button}") ? text : text.replaceAll("${position.button}", "${styles.button} ${position.button}");
      return { contents: fixed, loader: "tsx" };
    });
  },
};

// esbuild's local-css renames container names per file (`container:
// window-content` becomes `container:Or` in one module, `@container sn` in
// another), so a container query that names another module's container
// never matches. Next keeps them global, e.g. Sidebar's narrow-window
// drawer rule depends on it. Put the original names back.
function globalContainerNames(js, css) {
  let out = css;
  for (const [, name, local] of js.matchAll(/"([a-zA-Z_][\w-]*)":"([\w$]+)"/g)) {
    const usedAsContainer = new RegExp(`(?:container(?:-name)?:|@container )${local}\\b`).test(out);
    if (!usedAsContainer) continue;
    out = out
      .replace(new RegExp(`(container(?:-name)?:)${local}\\b`, "g"), `$1${name}`)
      .replace(new RegExp(`(@container )${local}\\b`, "g"), `$1${name}`);
  }
  return out;
}

export async function build() {
  const result = await esbuild.build({
    entryPoints: [path.join(RUNTIME, "entry.tsx")],
    bundle: true,
    write: false,
    outdir: path.join(HERE, ".out"),
    format: "iife",
    platform: "browser",
    target: ["chrome110", "safari16"],
    jsx: "automatic",
    minify: true,
    legalComments: "none",
    logLevel: "warning",
    absWorkingDir: ROOT,
    tsconfig: path.join(ROOT, "tsconfig.json"),
    define: { "process.env.NODE_ENV": '"production"' },
    loader: { ".module.css": "local-css", ".css": "css", ".woff2": "dataurl", ".png": "dataurl", ".jpg": "dataurl", ".webp": "dataurl", ".svg": "dataurl" },
    plugins: [prototypePlugin],
  });
  const js = result.outputFiles.find((f) => f.path.endsWith(".js")).text;
  const css = globalContainerNames(js, result.outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? "");
  const data = await readFile(path.join(HERE, "dummy-data.js"), "utf8");
  // The exact Geist files next/font/google serves the real app (copied from .next/static/media).
  const font = await dataUri(path.join(HERE, "fonts/geist-latin.woff2"), "font/woff2");
  const monoFont = await dataUri(path.join(HERE, "fonts/geist-mono-latin.woff2"), "font/woff2");
  const icon = await dataUri(path.join(ROOT, "src/app/icon.png"), "image/png");
  const safe = (s) => s.replace(/<\/(script|style)/gi, "<\\/$1");
  // SPEC §1.2: one fake call video per call, by call id (videos/<id>.mp4).
  const videos = {};
  for (const name of (await readdir(path.join(HERE, "videos"))).filter((n) => n.endsWith(".mp4")).sort()) {
    videos[name.slice(0, -4)] = (await readFile(path.join(HERE, "videos", name))).toString("base64");
  }

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<!-- Desktop layout on every screen: phones show it scaled to fit. -->
<meta name="viewport" content="width=1280">
<title>Master's Wheel: prototype</title>
<link rel="icon" href="${icon}">
<!-- Generated by presentation/prototype/build.mjs from the real app (src/). Do not edit below the DUMMY DATA block by hand. -->
<script>
${safe(data.trim())}
</script>
<!-- Fake call videos (presentation/prototype/videos/, made by make-videos.mjs). -->
<script>
window.PROTOTYPE_VIDEOS = ${JSON.stringify(videos)};
</script>
<style>
@font-face{font-family:"Geist";src:url(${font}) format("woff2");font-weight:100 900;font-style:normal;font-display:block}
@font-face{font-family:"Geist Mono";src:url(${monoFont}) format("woff2");font-weight:100 900;font-style:normal;font-display:block}
/* next/font's metric-matched fallbacks: glyphs Geist lacks (e.g. the menu's →) render from these, as in the app. */
@font-face{font-family:"Geist Fallback";src:local(Arial);ascent-override:95.94%;descent-override:28.16%;line-gap-override:0%;size-adjust:104.76%}
@font-face{font-family:"Geist Mono Fallback";src:local(Arial);ascent-override:74.67%;descent-override:21.92%;line-gap-override:0%;size-adjust:134.59%}
:root{--font-geist-sans:"Geist","Geist Fallback";--font-geist-mono:"Geist Mono","Geist Mono Fallback"}
/* React's mount node: invisible to layout, so the app's own body flex rules apply as in Next. */
#app{display:contents}</style>
<style>
${safe(css)}
</style>
</head>
<body>
<div id="app"></div>
<script>
${safe(js)}
</script>
</body>
</html>
`;
  await writeFile(OUT, html);
  await mkdir(path.dirname(SITE_COPY), { recursive: true });
  await writeFile(SITE_COPY, html);
  return { out: OUT, siteCopy: SITE_COPY, bytes: Buffer.byteLength(html) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { out, siteCopy, bytes } = await build();
  console.log(`Wrote ${path.relative(ROOT, out)} and ${path.relative(ROOT, siteCopy)} (${(bytes / 1024 / 1024).toFixed(2)} MB)`);
}
