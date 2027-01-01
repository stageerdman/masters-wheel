// The page's closing button reads "Experience it" and opens the Master's
// Wheel portfolio page in a new tab: the link is in the source page, and
// clicking it through the real site server opens that URL with no errors.
// (The portfolio page itself is stubbed, so the test runs offline.)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const site = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(site, "index.html"), "utf8");
const CTA_HREF = "https://hr.erdman.xyz/portfolio/p/master-s-wheel/";

test("the page has one 'Experience it' link to the portfolio page, opening in a new tab", () => {
  const links = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].filter((m) => /Experience it/.test(m[2]));
  assert.equal(links.length, 1);
  assert.match(links[0][1], new RegExp(`href="${CTA_HREF}"`));
  assert.match(links[0][1], /target="_blank"/);
  assert.match(links[0][1], /rel="noopener"/);
  assert.doesNotMatch(html, /Try it yourself/);
});

let server, base, browser;
before(async () => {
  server = spawn(process.execPath, [path.join(site, "server.mjs")], { env: { ...process.env, PORT: "0" } });
  base = await new Promise((resolve, reject) => {
    server.stdout.on("data", (d) => {
      const m = /http:\/\/localhost:(\d+)/.exec(String(d));
      if (m) resolve(`http://localhost:${m[1]}/`);
    });
    server.on("exit", (code) => reject(new Error(`site server exited (${code})`)));
  });
  browser = await chromium.launch({ args: ["--mute-audio"] }); // tests never make a sound
});
after(async () => {
  await browser?.close();
  server?.kill();
});

for (const [name, viewport] of [["laptop", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
  test(`on a ${name}, clicking 'Experience it' opens the portfolio page`, async () => {
    const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
    await context.route("https://hr.erdman.xyz/**", (r) => r.fulfill({ contentType: "text/html", body: "<title>portfolio</title>" }));
    const problems = [];
    context.on("page", (p) => {
      p.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
      p.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
      p.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    });
    try {
      const page = await context.newPage();
      await page.goto(base, { waitUntil: "domcontentloaded" });
      const cta = page.getByRole("link", { name: /Experience it/ });
      await cta.scrollIntoViewIfNeeded();
      assert.ok(await cta.isVisible(), "button is visible");
      const [tab] = await Promise.all([context.waitForEvent("page"), cta.click()]);
      await tab.waitForLoadState("domcontentloaded");
      assert.equal(tab.url(), CTA_HREF);
      assert.deepEqual(problems.filter((p) => !/favicon/.test(p)), []);
    } finally {
      await context.close();
    }
  });
}
