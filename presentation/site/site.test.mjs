// The presentation page must show all four core-feature visuals: each one is
// referenced by the page, sits inside the site folder (so any static server,
// or opening index.html as a file, finds it) and is a real 1440 × 1152 PNG.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const site = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(site, "index.html"), "utf8");

const expected = [
  "features/core_01_find-the-miss_2x.png",
  "features/core_02_second-chance_2x.png",
  "features/core_03_real-calls-count_2x.png",
  "features/core_04_coach_2x.png",
];

const section = html.slice(html.indexOf('<section class="features"'), html.indexOf("</section>"));
const srcs = [...section.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);

test("the features section points to the four visuals, in order", () => {
  assert.deepEqual(srcs, expected);
});

for (const src of expected) {
  test(`${src} exists in the site and is a 1440 × 1152 PNG`, () => {
    const file = path.join(site, src);
    assert.ok(fs.existsSync(file), `missing ${file}`);
    const buf = fs.readFileSync(file);
    assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "not a PNG");
    assert.equal(buf.readUInt32BE(16), 1440, "width");
    assert.equal(buf.readUInt32BE(20), 1152, "height");
  });
}

test("every visual has alt text", () => {
  const alts = [...section.matchAll(/<img\b[^>]*\balt="([^"]*)"/g)].map((m) => m[1].trim());
  assert.equal(alts.length, 4);
  for (const alt of alts) assert.ok(alt.length > 20, "alt text too short");
});
