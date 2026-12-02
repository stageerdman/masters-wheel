// Run with `npm test`. Prototype realism (docs/prototype-realism/SPEC.md §10):
// the dummy data is complete and consistent, and the stub replies follow the
// real parsers' formats.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { parseVictoryWallReply } from "../../src/lib/victoryWall/generate.ts";
import {
  KIND_PHRASES,
  drillForRow,
  formatScorecardReply,
  formatWinsReply,
  kindOfPrompt,
  mmss,
  mp4DurationSec,
  replyPauseMs,
  scorecardSteps,
  totalMs,
} from "./runtime/realism/steps.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");

function loadData() {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(join(HERE, "dummy-data.js"), "utf8"), sandbox);
  return sandbox.window.PROTOTYPE_DATA;
}

const DATA = loadData();
const CALLS = DATA.calls;
const EXPECTED_LINES = {
  "marta-discovery": 96,
  "jonas-intro": 45,
  "northwind-demo": 130,
  "elena-renewal": 60,
  "tomas-pricing": 78,
  "pinewick-discovery": 54,
};

function transcriptMd(call) {
  return call.transcript.map(([sec, who, text]) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")} - ${who}\n  ${text}\n`).join("\n");
}

test("1. every call is complete, items in criteria order", () => {
  assert.equal(CALLS.length, 6);
  const order = DATA.criteria.map((c) => c.id);
  for (const call of CALLS) {
    for (const key of ["id", "client", "company", "durationSec"]) assert.ok(call[key], `${call.title}: ${key}`);
    assert.ok(call.scorecard.summary.trim(), `${call.id}: summary`);
    assert.deepEqual(call.scorecard.items.map((it) => it.criterion), order, call.id);
  }
});

test("2. exactly one weak row per call, with a complete drill", () => {
  for (const call of CALLS) {
    const weak = call.scorecard.items.filter((it) => it.rating <= 2);
    assert.equal(weak.length, 1, call.id);
    const drill = weak[0].drill;
    assert.ok(drill.objective && drill.doneNote, call.id);
    assert.ok(drill.lines.length >= 1 && drill.lines.at(-1)[0] === "persona", `${call.id}: lines end on persona`);
    assert.ok(drill.replies.length >= 2 && drill.replies[drill.goalReply], `${call.id}: goal reply`);
    for (const it of call.scorecard.items) if (it.rating > 2) assert.equal(it.drill, undefined, `${call.id}/${it.criterion}`);
  }
});

test("3. every moment points at a transcript line", () => {
  for (const call of CALLS) {
    const seconds = new Set(call.transcript.map(([s]) => s));
    const check = (sec, what) => assert.ok(seconds.has(sec), `${call.id}: ${what} ${sec} (${mmss(sec)}) is no line`);
    for (const it of call.scorecard.items) {
      it.at.forEach((s) => check(s, `${it.criterion} at`));
      for (const m of it.reasoning.matchAll(/\[(\d+):(\d\d)\]/g)) check(Number(m[1]) * 60 + Number(m[2]), `${it.criterion} [mm:ss]`);
    }
    call.victoryWall.forEach((w) => check(w.at, "win"));
    call.questions.forEach((q) => check(q.at, "question"));
  }
});

test("4. wins are verbatim and survive the real parser", () => {
  for (const call of CALLS) {
    for (const w of call.victoryWall) {
      const line = call.transcript.find(([s]) => s === w.at);
      assert.ok(line[2].includes(w.quote), `${call.id}: "${w.quote}"`);
      assert.equal(line[1], "You", `${call.id}: wins are the rep's own words`);
    }
    const wins = parseVictoryWallReply(formatWinsReply(call.victoryWall), transcriptMd(call));
    assert.equal(wins.length, call.victoryWall.length, call.id);
  }
});

test("5. scorecard reply follows the parser's rules", () => {
  const source = readFileSync(join(ROOT, "src/lib/scorecard/generate.ts"), "utf8");
  for (const label of ['"==="', "CRITERION", "RATING", "REASONING", "TIMESTAMPS", "SUMMARY"]) assert.ok(source.includes(label), label);
  for (const call of CALLS) {
    const reply = formatScorecardReply(call.scorecard);
    const lines = reply.split("\n");
    const sep = lines.findIndex((l) => l.trim() === "===");
    assert.ok(sep > 0, call.id);
    assert.ok(lines[sep + 1].startsWith("SUMMARY: ") && lines[sep + 1].length > 9, call.id);
    for (const label of ["CRITERION", "RATING", "REASONING", "TIMESTAMPS"]) {
      assert.equal(lines.filter((l) => l.startsWith(`${label}: `)).length, 5, `${call.id}: ${label}`);
    }
    for (const l of lines.filter((x) => x.startsWith("TIMESTAMPS: "))) assert.match(l, /^TIMESTAMPS: \d\d:\d\d(, \d\d:\d\d)*$/);
  }
});

test("6. transcripts: line counts, no long gaps, end before the video ends", () => {
  for (const call of CALLS) {
    const n = call.transcript.length;
    const want = EXPECTED_LINES[call.id];
    assert.ok(Math.abs(n - want) <= want * 0.1, `${call.id}: ${n} lines, want ~${want}`);
    for (let i = 1; i < n; i++) {
      const gap = call.transcript[i][0] - call.transcript[i - 1][0];
      assert.ok(gap > 0 && gap <= 90, `${call.id}: gap ${gap}s before ${mmss(call.transcript[i][0])}`);
    }
    assert.ok(call.transcript.at(-1)[0] <= call.durationSec - 3, `${call.id}: last line`);
    assert.ok(call.transcript.some(([, who, text]) => who === call.client && text.includes(call.company.split(" ")[0])), `${call.id}: client names their company`);
  }
  assert.equal(CALLS[0].transcript.length, 96);
});

test("7. Marta's scorecard steps", () => {
  const steps = scorecardSteps(CALLS[0], DATA.criteria);
  assert.equal(steps[0].text, "Reading the call · 38 min, 96 lines…");
  assert.deepEqual(steps.map((s) => s.lands), [null, "opening", "discovery", "value", "objection", "close", "summary"]);
  assert.equal(steps[1].text, "Scoring Opening…");
  assert.equal(steps.at(-1).text, "Writing the summary…");
  assert.equal(totalMs(steps), 9100);
  assert.equal(steps[0].ms + steps[1].ms, 3300);
});

test("8. every weak row finds exactly its own call", () => {
  for (const call of CALLS) {
    for (const it of call.scorecard.items) {
      const hit = drillForRow(CALLS, { criterion: it.criterion, reasoning: it.reasoning, rating: it.rating });
      if (it.rating <= 2) assert.equal(hit?.call.id, call.id);
      else assert.equal(hit, null);
    }
  }
});

test("9. reply pause", () => {
  assert.equal(replyPauseMs("x".repeat(10)), 850);
  assert.equal(replyPauseMs("x".repeat(200)), 2500);
});

test("10. each stub kind phrase is still in its generator", () => {
  for (const [kind, { phrase, file }] of Object.entries(KIND_PHRASES)) {
    assert.ok(readFileSync(join(ROOT, file), "utf8").includes(phrase), `${kind}: ${file}`);
    assert.equal(kindOfPrompt(`xx ${phrase} yy`), kind);
  }
});

test("11. no real names", () => {
  const text = readFileSync(join(HERE, "dummy-data.js"), "utf8");
  for (const banned of ["Brightline", "Peter Ondrus", "Zdenek"]) assert.ok(!text.includes(banned), banned);
  assert.ok(!("drill" in DATA), "top-level drill removed");
});

test("12. one video per call, within budget, exactly durationSec long", () => {
  let total = 0;
  for (const call of CALLS) {
    const bytes = readFileSync(join(HERE, "videos", `${call.id}.mp4`));
    assert.ok(bytes.length <= 600 * 1024, `${call.id}: ${bytes.length} bytes`);
    total += bytes.length;
    const seconds = mp4DurationSec(bytes);
    assert.ok(Math.abs(seconds - call.durationSec) <= 1, `${call.id}: ${seconds} s, want ${call.durationSec}`);
  }
  assert.ok(total <= 3 * 1024 * 1024, `all videos: ${total} bytes`);
});
