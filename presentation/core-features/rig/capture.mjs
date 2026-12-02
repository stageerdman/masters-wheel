// Renders the four core-feature visuals (docs/core-features/04-visual-spec.md)
// from the REAL app: each state is opened in the running app (states.mjs),
// the real DOM nodes are cloned (CSS-module classes and app tokens intact)
// into a 720x576 black stage, and that stage is screenshot at 2x.
// Usage: node presentation/core-features/rig/capture.mjs [1 2 3 4]
import path from "node:path";
import { fileURLToPath } from "node:url";
import { done } from "../../loop-video/rig/lib.mjs";
import { STATES } from "./states.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, "..");
const W = 720;
const H = 576;
const ZOOM = 1.2;

// Runs in the page. Builds #cf-stage from a spec:
//  pane: {x, y, w, h}            frame coords; may run past the frame (bleed)
//  fade: ["top","right",...]      cropped edges that fade to black
//  content: {src, width, x, y, keep?, remove?, style?, anchor?: {sel, y}}
//  dim: [selectors in the clone]  shown at 40% opacity
//  bloom: {sel, rgb, a}           soft glow behind the focal element
//  text: [{x, y, html, style, right?}]  stage captions outside the pane
function buildStage(spec) {
  const { W, H, ZOOM } = spec;
  document.getElementById("cf-stage")?.remove();
  const stage = document.createElement("div");
  stage.id = "cf-stage";
  Object.assign(stage.style, {
    position: "fixed", left: "0", top: "0", width: W + "px", height: H + "px",
    background: "#000", overflow: "hidden", zIndex: "2147483647",
    fontFamily: "var(--font-geist-sans), Geist, system-ui, sans-serif",
  });
  const pane = document.createElement("div");
  const p = spec.pane;
  Object.assign(pane.style, {
    position: "absolute", left: p.x + "px", top: p.y + "px", width: p.w + "px", height: p.h + "px",
    background: "#0a0a0a", border: "1px solid #262626", borderRadius: "14px", overflow: "hidden",
    boxSizing: "border-box",
  });
  stage.appendChild(pane);

  const src = document.querySelector(spec.content.src);
  if (!src) throw new Error("no source " + spec.content.src);
  const clone = src.cloneNode(true);
  for (const sel of spec.content.remove ?? []) clone.querySelectorAll(sel).forEach((n) => n.remove());
  const wrap = document.createElement("div");
  Object.assign(wrap.style, {
    position: "absolute", left: spec.content.x + "px", top: spec.content.y + "px",
    width: spec.content.width + "px", zoom: String(ZOOM), color: "#ededed",
  });
  Object.assign(clone.style, { position: "static", width: "100%", height: "auto", maxHeight: "none", overflow: "visible", transform: "none", inset: "auto", margin: "0" }, spec.content.style ?? {});
  wrap.appendChild(clone);
  pane.appendChild(wrap);
  document.body.appendChild(stage);
  if (spec.prep) new Function("root", spec.prep)(clone);
  for (const sel of spec.dim ?? []) clone.querySelectorAll(sel).forEach((n) => (n.style.opacity = "0.4"));

  // Shift so an anchor element's top sits at frame y.
  const rel = (el) => {
    const r = el.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
  };
  if (spec.content.anchor) {
    const a = clone.querySelector(spec.content.anchor.sel) ?? clone;
    const dy = spec.content.anchor.y - rel(a).y;
    wrap.style.top = (spec.content.y + dy / ZOOM) + "px";
  }
  if (spec.bloom) {
    const t = clone.querySelector(spec.bloom.sel);
    if (!t) throw new Error("no bloom target " + spec.bloom.sel);
    const r = rel(t);
    const b = document.createElement("div");
    const pad = spec.bloom.pad ?? 8;
    Object.assign(b.style, {
      position: "absolute", left: (r.x - p.x - pad) + "px", top: (r.y - p.y - pad) + "px",
      width: (r.w + pad * 2) + "px", height: (r.h + pad * 2) + "px",
      borderRadius: "999px", background: `rgba(${spec.bloom.rgb},${spec.bloom.a})`, filter: "blur(24px)",
      pointerEvents: "none",
    });
    pane.insertBefore(b, wrap);
  }
  // Fade the cropped edges to black (20 % linear masks, intersected).
  const dir = { top: "to bottom", bottom: "to top", left: "to right", right: "to left" };
  const masks = Object.entries(spec.fade ?? {}).map(([e, pct]) => `linear-gradient(${dir[e]}, transparent 0%, #000 ${pct}%)`);
  if (masks.length) {
    pane.style.webkitMaskImage = masks.join(",");
    pane.style.webkitMaskComposite = masks.map(() => "source-in").join(",");
    pane.style.maskImage = masks.join(",");
    pane.style.maskComposite = "intersect";
  }
  for (const t of spec.text ?? []) {
    const d = document.createElement("div");
    d.innerHTML = t.html;
    Object.assign(d.style, {
      position: "absolute", top: t.y + "px", fontFamily: "inherit", fontWeight: "400",
      fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap",
    }, t.right != null ? { right: t.right + "px" } : { left: t.x + "px" }, t.style ?? {});
    stage.appendChild(d);
  }
  // Stop all motion: final frames only.
  for (const a of document.getAnimations()) {
    try { a.finish(); } catch { a.pause(); a.currentTime = 0; }
  }
  return true;
}

const F = '#f5f5f7';

const SPECS = {
  // 1 · Find the miss — bleeds top + right; red bloom behind 38:10.
  1: {
    file: "core_01_find-the-miss_2x.png",
    // Opening and Discovery stay in the list (real spacing) but are hidden:
    // they sit in the long top fade, so Value is "half faded into the top".
    pane: { x: 96, y: -40, w: 760, h: 520 },
    fade: { top: 56, right: 20 },
    content: {
      src: "#cf-src",
      width: 440, x: 34, y: 0,
      anchor: { sel: '[data-cf="value"]', y: 214 },
      style: { listStyle: "none", padding: "0" },
    },
    prep: `root.querySelectorAll('[data-cf="opening"],[data-cf="discovery"]').forEach(n => n.style.visibility = "hidden");`,
    dim: ['[data-cf="value"]', '[data-cf="objection"]'],
    bloom: { sel: '[class*="ScorecardRow-styles-module"][class*="__timestamp"]', rgb: "220,38,38", a: 0.18, pad: 14 },
  },
};

async function render(n) {
  const { page, context } = await STATES[n]();
  const spec = { ...SPECS[n], W, H, ZOOM };
  if (n === "1") {
    // Clone the rows' list; keep Value, Objection handling, Close.
    await page.evaluate(() => {
      const rows = [...document.querySelectorAll('[class*="ScorecardRow-styles-module"][class*="__root"]')];
      const list = rows[0].closest("ul");
      list.id = "cf-src";
      const names = ["opening", "discovery", "value", "objection", "close"];
      rows.forEach((r, i) => r.closest("li").setAttribute("data-cf", names[i]));
    });
  }
  await page.evaluate(buildStage, spec);
  await page.waitForTimeout(300);
  const file = path.join(OUT, spec.file);
  await page.locator("#cf-stage").screenshot({ path: file, animations: "disabled" });
  console.log("rendered", spec.file);
  await context.close();
}

const which = process.argv.slice(2);
for (const n of which.length ? which : Object.keys(SPECS)) await render(n);
await done();
