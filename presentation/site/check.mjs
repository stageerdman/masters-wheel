// Checks the presentation page: every request answers 200/206, no console errors,
// and saves full-page shots for a 13" laptop and a phone to debug/ (gitignored).
// Run with the site up: PORT=3600 node presentation/site/check.mjs
import { chromium } from "playwright";

const url = `http://localhost:${process.env.PORT || 3599}/`;
const browser = await chromium.launch();
let failed = 0;
for (const [name, viewport, scale] of [["laptop", { width: 1440, height: 900 }, 2], ["phone", { width: 390, height: 844 }, 3]]) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: scale, reducedMotion: "reduce" });
  page.on("console", (m) => { if (m.type() === "error") { failed++; console.log(`[${name}] console: ${m.text()}`); } });
  page.on("response", (r) => { if (r.status() >= 400) { failed++; console.log(`[${name}] ${r.status()} ${r.url()}`); } });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } });
  await page.waitForLoadState("networkidle");
  const imgs = await page.$$eval(".feat img", (els) => els.map((i) => `${i.complete && i.naturalWidth}`));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(`[${name}] feature images natural widths: ${imgs.join(", ")} · horizontal overflow: ${overflow}px`);
  if (imgs.some((w) => w !== "1440") || overflow > 0) failed++;
  await page.screenshot({ path: new URL(`debug/${name}.png`, import.meta.url).pathname, fullPage: true });
  await page.close();
}
await browser.close();
console.log(failed ? `FAILED (${failed})` : "OK");
process.exit(failed ? 1 : 0);
