// Dev probe: open the built prototype from disk, log errors, screenshot a route.
// node presentation/prototype/probe.mjs [hash] [w] [h]
import { chromium } from "playwright";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = pathToFileURL(path.join(here, "../site/try/masters-wheel-prototype.html")).href;
const shots = path.join(here, ".shots");
fs.mkdirSync(shots, { recursive: true });
const hash = process.argv[2] || "";
const w = +(process.argv[3] || 1280), h = +(process.argv[4] || 800);

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: w, height: h } });
p.on("pageerror", (e) => console.log("PAGEERROR", e.message, e.stack?.split("\n").slice(0, 4).join(" | ")));
p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("CONSOLE", m.type(), m.text().slice(0, 300)); });
p.on("request", (r) => { if (!r.url().startsWith("file:") && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) console.log("REQUEST", r.url()); });
await p.goto(file + (hash ? "#" + hash : ""));
await p.waitForTimeout(1500);
const name = (hash || "root").replace(/[^a-z0-9]+/gi, "_") + `_${w}`;
await p.screenshot({ path: path.join(shots, name + ".png") });
console.log("TEXT", (await p.evaluate(() => document.body.innerText)).slice(0, 800));
await b.close();
