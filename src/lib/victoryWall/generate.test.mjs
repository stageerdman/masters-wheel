// Run with `npm test`. Parser, clip window and verbatim guard — the logic
// that decides what lands on the wall.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { normalizeClip, parseVictoryWallReply, quoteIsVerbatim } from "./generate.ts";

const TRANSCRIPT = `---
title: Demo
---
**Seller** [00:05]
Hi Anna, thanks for making time today.

**Prospect** [00:40]
Honestly the price feels high for us.

**Seller** [00:52]
I hear you. What would it cost you if leads keep going cold for another quarter?

**Seller** [1:02:10]
So shall we lock in Thursday at ten for the kickoff?
`;

function block({ type = "rapport", quote = "thanks for making time today", ts = "00:05", clip = "00:00 - 00:20", why = "Warm open." } = {}) {
  return [
    `TYPE: ${type}`,
    `QUOTE: ${quote}`,
    ts === null ? null : `TIMESTAMP: ${ts}`,
    clip === null ? null : `CLIP: ${clip}`,
    `WHY: ${why}`,
  ]
    .filter((line) => line !== null)
    .join("\n");
}

test("parses well-formed blocks with preamble and indentation", () => {
  const reply = `Here are the wins:\n  ${block()}\n\n${block({
    type: "objection-handled",
    quote: "What would it cost you if leads keep going cold",
    ts: "[00:52]",
    clip: "[00:40] - [01:20]",
  })}`;
  const wins = parseVictoryWallReply(reply, TRANSCRIPT);
  assert.equal(wins.length, 2);
  assert.deepEqual(wins[1], {
    id: "w2",
    type: "objection-handled",
    quote: "What would it cost you if leads keep going cold",
    timestampSec: 52,
    clipStartSec: 40,
    clipEndSec: 80,
    why: "Warm open.",
  });
});

test("parses h:mm:ss timestamps and clip times", () => {
  const [win] = parseVictoryWallReply(
    block({ type: "next-step-locked", quote: "shall we lock in Thursday at ten", ts: "1:02:10", clip: "1:01:50 - 1:02:30" }),
    TRANSCRIPT
  );
  assert.equal(win.timestampSec, 3730);
  assert.equal(win.clipStartSec, 3710);
  assert.equal(win.clipEndSec, 3750);
});

test("skips blocks missing a required field and drops unknown types", () => {
  const reply = [block({ ts: null }), block({ type: "hard-sell" }), block({ why: "" })].join("\n\n");
  assert.deepEqual(parseVictoryWallReply(reply, TRANSCRIPT), []);
});

test("a missing CLIP line keeps the win with the fallback window", () => {
  const [win] = parseVictoryWallReply(block({ ts: "00:52", quote: "I hear you", clip: null }), TRANSCRIPT);
  assert.equal(win.clipStartSec, 47);
  assert.equal(win.clipEndSec, 77);
});

test("none becomes null time and null clip", () => {
  const [win] = parseVictoryWallReply(block({ ts: "none", clip: "none" }), TRANSCRIPT);
  assert.equal(win.timestampSec, null);
  assert.equal(win.clipStartSec, null);
  assert.equal(win.clipEndSec, null);
});

test("sorts by time with nulls last, keeps 6, ids w1..wN", () => {
  const blocks = [block({ ts: "none" })];
  for (let i = 9; i >= 1; i--) blocks.push(block({ ts: `00:0${i}` }));
  const wins = parseVictoryWallReply(blocks.join("\n"), TRANSCRIPT);
  assert.equal(wins.length, 6);
  assert.deepEqual(wins.map((w) => w.timestampSec), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(wins.map((w) => w.id), ["w1", "w2", "w3", "w4", "w5", "w6"]);
  const [first, second] = parseVictoryWallReply([block({ ts: "none" }), block({ ts: "00:05" })].join("\n"), TRANSCRIPT);
  assert.equal(first.timestampSec, 5);
  assert.equal(second.timestampSec, null);
});

test("an empty reply gives no wins without throwing", () => {
  assert.deepEqual(parseVictoryWallReply("", TRANSCRIPT), []);
  assert.deepEqual(parseVictoryWallReply("No wins on this call.", TRANSCRIPT), []);
});

test("a quote that was never said is dropped", () => {
  assert.deepEqual(parseVictoryWallReply(block({ quote: "We guarantee results in a week" }), TRANSCRIPT), []);
});

test("quoteIsVerbatim ignores case, punctuation, spacing and [mm:ss] tokens", () => {
  assert.ok(quoteIsVerbatim("I HEAR YOU — what would it cost you", TRANSCRIPT));
  assert.ok(quoteIsVerbatim("So, what matters most?", "So [00:10] what matters most"));
  assert.equal(quoteIsVerbatim("today. Honestly the price", TRANSCRIPT), false, "never spans a speaker change");
});

test("quoteIsVerbatim accepts trimmed fragments only in order", () => {
  assert.ok(quoteIsVerbatim("I hear you… leads keep going cold", TRANSCRIPT));
  assert.ok(quoteIsVerbatim("I hear you... another quarter", TRANSCRIPT));
  assert.equal(quoteIsVerbatim("another quarter… I hear you", TRANSCRIPT), false);
  assert.equal(quoteIsVerbatim("I hear you, totally", TRANSCRIPT), false);
  assert.equal(quoteIsVerbatim("hea", TRANSCRIPT), false);
  assert.equal(quoteIsVerbatim("…", TRANSCRIPT), false);
});

test("works on a long quote and a non-English transcript with accents", () => {
  const dutch = "**Verkoper** [02:03]\nWat zou het u kosten als uw team nóg een kwartaal zonder één goed proces werkt, eerlijk gezegd?";
  assert.ok(quoteIsVerbatim("Wat zou het u kosten als uw team nog een kwartaal", dutch) === false);
  assert.ok(quoteIsVerbatim("wat zou het u kosten als uw team nóg een kwartaal zonder één goed proces werkt eerlijk gezegd", dutch));
  const [win] = parseVictoryWallReply(
    block({ type: "great-question", quote: "Wat zou het u kosten … zonder één goed proces", ts: "02:03", clip: "01:50 - 02:20" }),
    dutch
  );
  assert.equal(win.quote, "Wat zou het u kosten … zonder één goed proces");
});

test("normalizeClip: null time gives no clip", () => {
  assert.deepEqual(normalizeClip(null, 1, 30), { clipStartSec: null, clipEndSec: null });
});

test("normalizeClip: missing, reversed or quote-excluding windows fall back to [t-5, t+25]", () => {
  const fallback = { clipStartSec: 95, clipEndSec: 125 };
  assert.deepEqual(normalizeClip(100, null, null), fallback);
  assert.deepEqual(normalizeClip(100, 120, 110), fallback);
  assert.deepEqual(normalizeClip(100, 60, 90), fallback);
  assert.deepEqual(normalizeClip(2, null, 10), { clipStartSec: 0, clipEndSec: 27 });
});

test("normalizeClip: start after the quote moves to the quote", () => {
  assert.deepEqual(normalizeClip(100, 104, 130), { clipStartSec: 100, clipEndSec: 130 });
});

test("normalizeClip: long windows are cut to 120 s and still hold the quote", () => {
  assert.deepEqual(normalizeClip(100, 10, 310), { clipStartSec: 10, clipEndSec: 130 });
  assert.deepEqual(normalizeClip(250, 0, 300), { clipStartSec: 245, clipEndSec: 365 });
});

test("normalizeClip: a 1 s window is stretched to 3 s", () => {
  assert.deepEqual(normalizeClip(100, 100, 101), { clipStartSec: 100, clipEndSec: 103 });
});

test("normalizeClip: every result holds 3 ≤ length ≤ 120 and start ≤ t < end", () => {
  const cases = [
    [0, null, null], [0, 0, 1], [5, 0, 500], [60, 59, 60], [60, 70, 80], [300, 0, 1000],
    [300, 299, 301], [3730, 3710, 3750], [10, -5, 5], [7, 6.4, 9.2],
  ];
  for (const [t, start, end] of cases) {
    const { clipStartSec: s, clipEndSec: e } = normalizeClip(t, start, end);
    assert.ok(e - s >= 3 && e - s <= 120, `length for ${[t, start, end]}`);
    assert.ok(s <= t && t < e, `contains quote for ${[t, start, end]}`);
    assert.ok(Number.isInteger(s) && Number.isInteger(e), `whole seconds for ${[t, start, end]}`);
  }
});

test("the prompt asks for clips of 2 minutes at most, in the CLIP: line", () => {
  const source = readFileSync(new URL("./generate.ts", import.meta.url), "utf8");
  assert.ok(source.includes("2 minutes"));
  assert.ok(source.includes("CLIP: <start"));
  assert.equal(/model:|effort:/.test(source), false, "default model, no override");
});
