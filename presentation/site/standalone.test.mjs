// standalone.html is the whole presentation page in one file. It must match
// what bundle.mjs builds from index.html today, reference nothing outside
// itself, and, copied alone into an empty folder and opened from file://
// with the network cut, load with no errors: font, logo, the four visuals
// and the playing film all present, and the button still going to the
// portfolio page. Checked in Chromium and WebKit (Safari's engine).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium, webkit } from "playwright";
import { build, OUT } from "./bundle.mjs";

const CTA_HREF = "https://hr.erdman.xyz/portfolio/p/master-s-wheel/";
const html = fs.readFileSync(OUT, "utf8");

test("standalone.html is up to date with index.html (run npm run site:standalone)", () => {
  assert.ok(build() === html, "standalone.html is stale: run npm run site:standalone");
});

test("it references no file outside itself", () => {
  const refs = [...html.matchAll(/\b(?:src|href)="([^"]*)"|url\("([^"]*)"\)/g)].map((m) => m[1] ?? m[2]);
  const external = refs.filter((r) => !r.startsWith("data:") && r !== CTA_HREF);
  assert.deepEqual(external, []);
});

let dir;
before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "mw-standalone-test-"));
  fs.copyFileSync(OUT, path.join(dir, "standalone.html"));
});
after(() => fs.rmSync(dir, { recursive: true, force: true }));

for (const [engine, type] of [["Chromium", chromium], ["WebKit", webkit]]) {
  test(`${engine}: the copied-out file works fully offline`, { timeout: 60000 }, async () => {
    // Tests never make a sound; WebKit's page only has a muted loop.
    const browser = await type.launch(type === chromium ? { args: ["--mute-audio"] } : {});
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const problems = [];
    await context.route(/^https?:/, (r) => {
      if (r.request().url() === CTA_HREF) return r.fulfill({ contentType: "text/html", body: "<title>portfolio</title>" });
      problems.push(`network: ${r.request().url()}`);
      return r.abort();
    });
    context.on("page", (p) => {
      p.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
      p.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
      p.on("requestfailed", (r) => { if (r.url() !== CTA_HREF) problems.push(`failed: ${r.url().slice(0, 80)}`); });
    });
    try {
      const page = await context.newPage();
      await page.goto(pathToFileURL(path.join(dir, "standalone.html")).href, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.fonts.check("600 19px Geist")), "Geist font loaded");
      // The visuals are lazy: scroll them all into view, then wait until each has loaded.
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } });
      await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 10000 });
      const imgs = await page.$$eval("img", (els) => els.map((i) => i.naturalWidth));
      assert.equal(imgs.length, 5, "logo + four visuals");
      assert.ok(imgs.every((w) => w > 0), `every image decodes: ${imgs}`);
      assert.deepEqual(imgs.slice(1), [1440, 1440, 1440, 1440]);
      await page.waitForFunction(() => { const v = document.querySelector(".film video"); return v.readyState >= 2 && v.currentTime > 0.2; }, null, { timeout: 15000 });
      const cta = page.getByRole("link", { name: /Experience it/ });
      await cta.scrollIntoViewIfNeeded();
      assert.equal(await cta.getAttribute("href"), CTA_HREF);
      const [tab] = await Promise.all([context.waitForEvent("page"), cta.click()]);
      await tab.waitForLoadState("domcontentloaded");
      assert.equal(tab.url(), CTA_HREF);
      assert.deepEqual(problems, []);
    } finally {
      await browser.close();
    }
  });
}
