// Run with `npm test`. The pure box work behind the index-first view.
import assert from "node:assert/strict";
import { test } from "node:test";
import { boxes, faststartPlan, locateMdat, mapRange, parseRange, shiftChunkOffsets } from "./mp4.js";
import { box, chunkTable, quicktime } from "./mp4.testkit.mjs";

test("locateMdat finds the media data, and says no for a file that's already index first", () => {
  const { file, mdatStart, mdatEnd } = quicktime();
  assert.deepEqual(locateMdat(file.subarray(0, 64)), { start: mdatStart, end: mdatEnd });
  const indexFirst = new Uint8Array([...box("ftyp", 12), ...box("moov", 8), ...box("mdat", 8)]);
  assert.equal(locateMdat(indexFirst), null);
  assert.equal(locateMdat(file.subarray(0, 30)), null, "head too short to see the mdat header");
});

test("chunk offsets move by delta in stco and co64, in every track", () => {
  const { moov } = quicktime();
  const shifted = shiftChunkOffsets(moov, 1000);
  assert.deepEqual(chunkTable(shifted, "stco"), chunkTable(moov, "stco").map((o) => o + 1000));
  assert.deepEqual(chunkTable(shifted, "co64"), chunkTable(moov, "co64").map((o) => o + 1000));
  assert.notDeepEqual(chunkTable(moov, "stco"), chunkTable(shifted, "stco"), "the original is left alone");
});

test("an offset that would overflow 32 bits means no rewrite", () => {
  const { moov } = quicktime({ stco: [0xffffff00] });
  assert.equal(shiftChunkOffsets(moov, 0x1000), null);
});

test("the plan puts head + shifted moov first; ranges split at the prefix", () => {
  const { file, mdatStart, mdatEnd } = quicktime();
  const plan = faststartPlan(file.subarray(0, 64), file.subarray(mdatEnd), file.length);
  const moovSize = file.length - mdatEnd;
  assert.equal(plan.prefix.length, mdatStart + moovSize);
  assert.deepEqual(boxes(plan.prefix).map((b) => b.type), ["ftyp", "wide", "moov"]);
  const split = plan.prefix.length;
  assert.deepEqual(mapRange(plan, 0, 9), { fromPrefix: [0, 10], fromFile: null });
  assert.deepEqual(mapRange(plan, split - 2, split + 3), { fromPrefix: [split - 2, split], fromFile: [mdatStart, mdatStart + 3] });
  assert.deepEqual(mapRange(plan, split + 10, split + 19), { fromPrefix: null, fromFile: [mdatStart + 10, mdatStart + 19] });
});

test("no plan when something follows the moov", () => {
  const { file, mdatEnd } = quicktime();
  const withTrailer = new Uint8Array([...file, ...box("free", 8)]);
  assert.equal(faststartPlan(withTrailer.subarray(0, 64), withTrailer.subarray(mdatEnd), withTrailer.length), null);
});

test("parseRange reads the forms players send", () => {
  assert.deepEqual(parseRange("bytes=0-1", 100), [0, 1]);
  assert.deepEqual(parseRange("bytes=90-", 100), [90, 99]);
  assert.deepEqual(parseRange("bytes=-10", 100), [90, 99]);
  assert.deepEqual(parseRange("bytes=50-500", 100), [50, 99]);
  assert.equal(parseRange("bytes=100-", 100), "unsatisfiable");
  assert.equal(parseRange("bytes=0-1,5-6", 100), null);
  assert.equal(parseRange("items=0-1", 100), null);
});
