// Debug helper: open one visual's app state and save a full-viewport shot
// plus an HTML dump to rig/debug/ (git-ignored, never a deliverable).
// Usage: node presentation/core-features/rig/probe.mjs <1|2|3|4>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { done } from "../../loop-video/rig/lib.mjs";
import { STATES } from "./states.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const dbg = path.join(here, "debug");
fs.mkdirSync(dbg, { recursive: true });

const n = process.argv[2] || "1";
const { page } = await STATES[n]();
await page.screenshot({ path: path.join(dbg, `state_${n}.png`) });
fs.writeFileSync(path.join(dbg, `state_${n}.html`), await page.content());
console.log("saved debug state", n);
await done();
