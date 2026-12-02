// Opens masters-wheel-prototype.html straight from disk (file://) in
// Chromium and clicks through every main flow on the dummy data.
//   node --test presentation/prototype/prototype.test.mjs
// Screenshots of each step land in presentation/prototype/.shots/ (not committed).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(here, "masters-wheel-prototype.html");
const SITE_COPY = path.join(here, "../site/try/masters-wheel-prototype.html");
const URL = pathToFileURL(FILE).href;
const SHOTS = path.join(here, ".shots");
fs.mkdirSync(SHOTS, { recursive: true });

test("the prototype sits in presentation/prototype/ and the site's copy is identical", () => {
  assert.ok(fs.existsSync(FILE), `missing ${FILE}: run npm run prototype`);
  assert.ok(fs.statSync(FILE).size > 1_000_000, "not the bundled prototype");
  assert.ok(fs.readFileSync(FILE).equals(fs.readFileSync(SITE_COPY)), "site/try copy differs: run npm run prototype");
});

let browser;
before(async () => {
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
});

// A fresh page with error and network watchers. Fails the test on any
// page error, console error or request that leaves the file.
async function open(t, hash = "", viewport = { width: 1280, height: 800 }, extra = {}) {
  const context = await browser.newContext({ viewport, ...extra });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console: ${m.text()}`);
  });
  page.on("request", (r) => {
    if (!/^(file|data|blob):/.test(r.url())) problems.push(`network: ${r.url()}`);
  });
  t.after(async () => {
    await context.close();
    assert.deepEqual(problems, [], "no errors and no network requests");
  });
  await page.goto(URL + (hash ? `#${hash}` : ""));
  return page;
}

const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

test("the file is self-contained and holds only dummy data", () => {
  const html = fs.readFileSync(FILE, "utf8");
  assert.ok(html.indexOf("window.PROTOTYPE_DATA") < html.indexOf("<style>"), "dummy data block comes first");
  assert.doesNotMatch(html, /\s(src|href)=["']?https?:/i, "no external src/href");
  // The Tauri mock's invented home is /Users/demo; nothing from the real machine.
  const home = path.dirname(path.dirname(path.dirname(here))).split(path.sep).slice(0, 3).join("/");
  for (const s of ["Peter Ondrus", "Zdenek", home + "/", "localhost:"]) assert.ok(!html.includes(s), `no "${s}" in the file`);
});

test("main menu renders and opens Performance Review", async (t) => {
  const page = await open(t);
  await page.getByText("Performance Review", { exact: true }).first().waitFor();
  await page.waitForTimeout(600);
  await shot(page, "01_main-menu");
  await page.getByText("Performance Review", { exact: true }).first().click();
  await page.getByPlaceholder("Search sessions").waitFor();
  assert.match(await page.evaluate(() => location.hash), /performance-review/);
});

test("call list, scorecard categories and Victory Wall", async (t) => {
  const page = await open(t, "/performance-review");
  for (const title of [
    "Marta Kovac — Discovery call",
    "Jonas Weber — Intro call",
    "Northwind Logistics — Demo",
    "Elena Varga — Renewal",
    "Tomas Hruby — Pricing call",
    "Brightline Studio — Discovery",
  ]) {
    await page.getByText(title, { exact: true }).first().waitFor();
  }
  await page.getByText("Marta Kovac — Discovery call", { exact: true }).first().click();
  for (const c of ["Opening", "Discovery", "Value", "Objection handling", "Close"]) {
    await page.getByText(c, { exact: true }).first().waitFor();
  }
  await page.getByText("Close", { exact: true }).last().click();
  await page.getByText("The call ended without a booked next step.").waitFor();
  await page.waitForTimeout(500);
  await shot(page, "02_scorecard");

  await page.getByRole("button", { name: "Victory Wall" }).click();
  await page.getByText("How is the team settling into the new office?").first().waitFor();
  await page.waitForTimeout(500);
  await shot(page, "03_victory-wall");

  await page.getByRole("button", { name: "Client Card" }).click();
  await page.getByText("New hires take three months to become productive.").first().waitFor();
  await page.getByRole("button", { name: "Transcript" }).click();
  await page.getByText("Doubled. So what broke first when you grew that fast?").first().waitFor();
  await shot(page, "04_transcript");

  // Another call, then back to the main menu through the header logo.
  await page.getByText("Jonas Weber — Intro call", { exact: true }).first().click();
  await page.getByText("Thanks for joining today, Jonas.").first().waitFor();
});

test("Second chance: the drill answers back in the Training Room", async (t) => {
  const page = await open(t, "/training");
  await page.getByText("Close drill — Marta Kovac").first().waitFor();
  await page.getByText("Close drill — Marta Kovac").first().click();
  await page.getByText("Put that way, it's cheaper than waiting.").first().waitFor();
  await page.waitForTimeout(500);
  await shot(page, "05_second-chance");
  const box = page.getByRole("textbox").last();
  await box.fill("So shall we book Thursday to walk your team through it?");
  await box.press("Enter");
  await page.getByText("Thursday could work. What would we cover?").first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(400);
  await shot(page, "06_second-chance-reply");
});

test("Coach chat: history opens and a new message gets a streamed reply", async (t) => {
  const page = await open(t, "/chat");
  await page.getByText("Before Jonas", { exact: true }).first().click();
  await page.getByText("Am I ready for Jonas?").first().waitFor();
  await page.waitForTimeout(500);
  await shot(page, "07_coach-history");
  const box = page.getByPlaceholder("Message…");
  await box.fill("How do I ask for the date without sounding pushy?");
  await page.getByRole("button", { name: "Send message" }).click();
  await page.getByText("Tie the date to her own number.", { exact: false }).first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(1500);
  await shot(page, "08_coach-reply");
});

test("phone: opens and the call detail works at 390x844", async (t) => {
  const page = await open(t, "/performance-review", { width: 390, height: 844 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  await page.getByText("Marta Kovac — Discovery call", { exact: true }).first().waitFor();
  await page.getByText("Objection handling", { exact: true }).first().waitFor();
  await shot(page, "09_phone-performance-review");
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(width <= 1300, `page fits the desktop layout width (got ${width})`);
});
