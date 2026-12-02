// Debug helper: list elements inside a CSS-pixel box on a stage.
// node rig/probe.mjs <route> <x0> <y0> <x1> <y1> [stage]
import { openStage, done } from "./lib.mjs";
const [route = "/performance-review", x0 = 0, y0 = 0, x1 = 1280, y1 = 720, stage = "transcript"] = process.argv.slice(2);
const { page } = await openStage(stage, route);
const out = await page.evaluate(([x0, y0, x1, y1]) => {
  const r = [];
  for (const e of document.querySelectorAll("body *")) {
    const b = e.getBoundingClientRect();
    if (b.width && b.left >= x0 && b.top >= y0 && b.right <= x1 && b.bottom <= y1)
      r.push(`${e.tagName} .${String(e.className?.baseVal ?? e.className).slice(0, 70)} [${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}] ${(e.childElementCount ? "" : e.textContent || "").slice(0, 30)}`);
  }
  return r;
}, [x0, y0, x1, y1].map(Number));
console.log(out.join("\n"));
await done();
