// The page's "Try it yourself" button must open the clickable prototype:
// the link is on the page, its target sits inside the site folder (so any
// static server, or opening index.html as a file, finds it), and clicking it
// through the real site server opens the working app with no errors.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const site = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(site, "index.html"), "utf8");
const HREF = "try/masters-wheel-prototype.html";

test("the page has one 'Try it yourself' link to the prototype, opening in a new tab", () => {
  const links = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].filter((m) => /Try it yourself/.test(m[2]));
  assert.equal(links.length, 1);
  assert.match(links[0][1], new RegExp(`href="${HREF}"`));
  assert.match(links[0][1], /target="_blank"/);
  assert.match(links[0][1], /rel="noopener"/);
});

test("the prototype file lives inside the site and is the full bundle", () => {
  const file = path.join(site, HREF);
  assert.ok(fs.existsSync(file), `missing ${file}`);
  const size = fs.statSync(file).size;
  assert.ok(size > 1_000_000, `only ${size} bytes: not the bundled prototype`);
  assert.match(fs.readFileSync(file, "utf8"), /window\.PROTOTYPE_DATA/);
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
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.kill();
});

for (const [name, viewport] of [["laptop", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
  test(`on a ${name}, clicking 'Try it yourself' opens the working prototype`, async () => {
    const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
    const problems = [];
    context.on("page", (p) => {
      p.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
      p.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
      p.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    });
    try {
      const page = await context.newPage();
      await page.goto(base, { waitUntil: "domcontentloaded" });
      const cta = page.getByRole("link", { name: /Try it yourself/ });
      await cta.scrollIntoViewIfNeeded();
      assert.ok(await cta.isVisible(), "button is visible");
      const [tab] = await Promise.all([context.waitForEvent("page"), cta.click()]);
      await tab.waitForLoadState("domcontentloaded");
      assert.equal(new URL(tab.url()).pathname, `/${HREF}`);
      await tab.getByText("Performance Review", { exact: true }).first().waitFor({ timeout: 15000 });
      assert.deepEqual(problems.filter((p) => !/favicon/.test(p)), []);
    } finally {
      await context.close();
    }
  });
}
