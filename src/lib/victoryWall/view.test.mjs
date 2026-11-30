// Run with `npm test`. Stored shape, state table and the card labels.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseVictoryWall } from "./index.ts";
import {
  addNewResult,
  clipAriaLabel,
  clipLengthLabel,
  clipSrc,
  hasClip,
  markRevealed,
  shouldStopClip,
  victoryWallStatus,
  winAriaLabel,
  winCountLabel,
} from "./view.ts";

const WIN = {
  id: "w1",
  type: "rapport",
  quote: "thanks for making time",
  timestampSec: 12,
  clipStartSec: 7,
  clipEndSec: 37,
  why: "Warm open.",
};
const withWins = { generatedAt: "2026-12-01T00:00:00Z", wins: [WIN] };
const noWins = { generatedAt: "2026-12-01T00:00:00Z", wins: [] };

test("parseVictoryWall round-trips, clip fields included", () => {
  assert.deepEqual(parseVictoryWall(JSON.stringify(withWins)), withWins);
  assert.deepEqual(parseVictoryWall(JSON.stringify(noWins)), noWins);
});

test("parseVictoryWall returns null for malformed JSON or shape", () => {
  assert.equal(parseVictoryWall("{not json"), null);
  assert.equal(parseVictoryWall(JSON.stringify({ wins: [] })), null);
});

test("a stored win without clip fields reads as a text-only card", () => {
  const legacy = { ...WIN };
  delete legacy.clipStartSec;
  delete legacy.clipEndSec;
  const [win] = parseVictoryWall(JSON.stringify({ ...noWins, wins: [legacy] })).wins;
  assert.equal(win.clipStartSec, null);
  assert.equal(win.clipEndSec, null);
  assert.equal(win.timestampSec, 12);
});

test("victoryWallStatus covers every row of the state table", () => {
  assert.equal(victoryWallStatus(null, false, null), "notRun");
  assert.equal(victoryWallStatus(null, true, null), "running");
  assert.equal(victoryWallStatus(null, true, "boom"), "running");
  assert.equal(victoryWallStatus(null, false, "boom"), "error");
  assert.equal(victoryWallStatus(withWins, false, null), "wins");
  assert.equal(victoryWallStatus(noWins, false, null), "noWins");
  assert.equal(victoryWallStatus(withWins, true, "boom"), "rerunning");
  assert.equal(victoryWallStatus(noWins, true, null), "rerunning");
  assert.equal(victoryWallStatus(withWins, false, "boom"), "rerunFailed");
});

test("labels match the copy table", () => {
  assert.equal(winCountLabel(1), "1 win");
  assert.equal(winCountLabel(4), "4 wins");
  assert.equal(winAriaLabel("Objection handled", 754), "Win: Objection handled, 12:34");
  assert.equal(winAriaLabel("Rapport", null), "Win: Rapport");
  assert.equal(clipLengthLabel(0, 45), "45 s");
  assert.equal(clipLengthLabel(10, 85), "1:15");
  assert.equal(clipLengthLabel(0, 120), "2:00");
  assert.equal(clipAriaLabel("Objection handled", 750, 795), "Clip: Objection handled, 12:30, 45 s");
});

test("clip source, stop and presence rules", () => {
  assert.equal(clipSrc("http://x/a.mp4", 740, 785), "http://x/a.mp4#t=740,785");
  assert.equal(shouldStopClip(784.9, 785), false);
  assert.equal(shouldStopClip(785, 785), true);
  assert.equal(shouldStopClip(800, 785), true);
  assert.equal(hasClip(WIN, "http://x/a.mp4"), true);
  assert.equal(hasClip(WIN, null), false);
  assert.equal(hasClip({ ...WIN, clipStartSec: null, clipEndSec: null }, "http://x/a.mp4"), false);
});

test("the reveal plays once: added on success, gone once revealed", () => {
  const added = addNewResult(new Set(), "rec-1");
  assert.ok(added.has("rec-1"));
  assert.equal(markRevealed(added, "rec-1").size, 0);
});
