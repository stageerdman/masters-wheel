// Run with `npm test` (node's built-in runner; Node strips the .ts types).
import assert from "node:assert/strict";
import { test } from "node:test";
import { FORMAT_PARSERS } from "./formats.ts";
import { parseCallDate } from "./callDate.ts";
import { findSalesperson } from "./callNotes.ts";
import { explainUnrecognizedTranscript } from "./unrecognized.ts";
import { readFileSync } from "node:fs";

function parse(raw) {
  for (const p of FORMAT_PARSERS) {
    const parsed = p(raw);
    if (parsed) return parsed;
  }
  return null;
}

function metaOf(parsed) {
  return Object.fromEntries(parsed.meta.map((f) => [f.key, f.value]));
}

const sample = [
  "# Záznam hovoru — 28. decembra 2026",
  "**Martin · 33:16**",
  "## Zhrnutie",
  "Martin predstavil ponuku a jozef sa pýtal na cenu.",
  "## Prepis",
  "**[0:27] Martin Hladeček:** Dobrý deň, tu Martin.  ",
  "**[0:49] jozef:** Dobrý deň, počúvam.  ",
  "",
].join("\n");

test("call notes: the sample's lines become timed segments per speaker", () => {
  assert.deepEqual(parse(sample).entries, [
    { speaker: "Martin Hladeček", seconds: 27, text: "Dobrý deň, tu Martin." },
    { speaker: "jozef", seconds: 49, text: "Dobrý deň, počúvam." },
  ]);
});

test("call notes: date, owner, length and salesperson become meta", () => {
  assert.deepEqual(metaOf(parse(sample)), {
    source: "call-notes",
    title: "Záznam hovoru — 28. decembra 2026",
    date: "2026-12-28",
    owner: "Martin",
    duration: "33:16",
    salesperson: "Martin Hladeček",
  });
});

test("call notes: the summary section is kept", () => {
  assert.equal(parse(sample).summary, "Martin predstavil ponuku a jozef sa pýtal na cenu.");
});

test("call notes: CRLF line endings parse the same", () => {
  const crlf = parse(sample.replace(/\n/g, "\r\n"));
  assert.deepEqual(crlf, parse(sample));
});

test("call notes: h:mm:ss timestamps", () => {
  const raw = sample.replace("[0:49]", "[1:02:03]");
  assert.equal(parse(raw).entries[1].seconds, 3723);
});

test("call notes: no summary section still parses, summary is null", () => {
  const raw = ["# Call", "**Martin · 10:00**", "## Transcript", "**[0:01] Martin:** Hi.", "**[0:05] Jozef:** Hello."].join("\n");
  const parsed = parse(raw);
  assert.equal(parsed.summary, null);
  assert.equal(parsed.entries.length, 2);
});

test("call notes: English (or any) heading words work — sections found by structure", () => {
  const raw = sample.replace("# Záznam hovoru — 28. decembra 2026", "# Call notes — December 28, 2026")
    .replace("## Zhrnutie", "## Summary")
    .replace("## Prepis", "## Transcript");
  const parsed = parse(raw);
  assert.equal(metaOf(parsed).date, "2026-12-28");
  assert.equal(parsed.summary, "Martin predstavil ponuku a jozef sa pýtal na cenu.");
  assert.equal(parsed.entries.length, 2);
});

test("call notes: wrapped lines continue the line above", () => {
  const raw = sample.replace("Dobrý deň, počúvam.  ", "Dobrý deň,\npočúvam.");
  assert.equal(parse(raw).entries[1].text, "Dobrý deň, počúvam.");
});

test("salesperson: owner matches regardless of case and diacritics", () => {
  assert.equal(findSalesperson("martin hladecek", ["jozef", "Martin Hladeček"]), "Martin Hladeček");
  assert.equal(findSalesperson("Martin Hladeček", ["Martin", "jozef"]), "Martin");
  assert.equal(findSalesperson("Jozef", ["Martin Hladeček", "jozef"]), "jozef");
  assert.equal(findSalesperson("Peter", ["Martin Hladeček", "jozef"]), null);
  assert.equal(findSalesperson("Mart", ["Martin Hladeček"]), null);
});

test("call date: Slovak, Czech, English, German and numeric forms", () => {
  assert.equal(parseCallDate("Záznam hovoru — 28. decembra 2026"), "2026-12-28");
  assert.equal(parseCallDate("Hovor 28. prosince 2026"), "2026-12-28");
  assert.equal(parseCallDate("Hovor 3. července 2026"), "2026-07-03");
  assert.equal(parseCallDate("Hovor 3. června 2026"), "2026-06-03");
  assert.equal(parseCallDate("Call notes — December 28, 2026"), "2026-12-28");
  assert.equal(parseCallDate("Gespräch 5. März 2026"), "2026-03-05");
  assert.equal(parseCallDate("2026-12-28 sync"), "2026-12-28");
  assert.equal(parseCallDate("28.12.2026"), "2026-12-28");
  assert.equal(parseCallDate("Weekly sync"), null);
});

test("canonical file keeps the summary: v1 with a ## Summary block", () => {
  const canonical = [
    "---",
    "source: call-notes",
    "---",
    "",
    "## Summary",
    "",
    "Short summary.",
    "",
    "**Martin Hladeček** [0:27]",
    "Dobrý deň.",
    "",
  ].join("\n");
  const parsed = parse(canonical);
  assert.equal(parsed.summary, "Short summary.");
  assert.deepEqual(parsed.entries, [{ speaker: "Martin Hladeček", seconds: 27, text: "Dobrý deň." }]);
});

// Regression: this real .txt export (plain `[m:ss] Name: text` lines, no
// headings, no bold) was refused as "not supported".
const clientResistance = readFileSync(
  new URL("../../../test-fixtures/client-resistance-txt/client-resistance.txt", import.meta.url),
  "utf8"
);

test("plain .txt call notes: the Client Resistance file imports with both speakers, timed", () => {
  const parsed = parse(clientResistance);
  assert.equal(parsed.entries.length, 89);
  assert.deepEqual([...new Set(parsed.entries.map((e) => e.speaker))], ["Martin Hladeček", "Gabriela"]);
  assert.deepEqual(parsed.entries[0], { speaker: "Martin Hladeček", seconds: 50, text: "Ant." });
  assert.deepEqual(parsed.entries.at(-1), { speaker: "Martin Hladeček", seconds: 18 * 60 + 49, text: "Zatím, ahoj." });
  assert.ok(parsed.entries.every((e) => e.seconds !== null));
});

test("plain .txt call notes: a colon in the spoken text stays text; CRLF, BOM and h:mm:ss read", () => {
  const raw = "﻿[0:05] Jane Doe: Agenda: pricing.\r\n[1:02:03] Bob: Ok.\r\n";
  assert.deepEqual(parse(raw).entries, [
    { speaker: "Jane Doe", seconds: 5, text: "Agenda: pricing." },
    { speaker: "Bob", seconds: 3723, text: "Ok." },
  ]);
});

test("plain .txt call notes: a summary section above the lines is kept", () => {
  const raw = "## Summary\nThey talked price.\n\n## Transcript\n[0:05] Jane: Hi.\n";
  assert.equal(parse(raw).summary, "They talked price.");
});

test("unrecognized transcripts say why", () => {
  assert.match(explainUnrecognizedTranscript("\u0000[\u00000\u0000:"), /UTF-8/);
  assert.match(explainUnrecognizedTranscript("  \n"), /empty/);
  assert.match(explainUnrecognizedTranscript("Just some notes."), /timestamped speaker lines/);
});

test("existing formats are not taken by the call-notes parser", () => {
  const fathom = "0:00 - Jane Doe (Acme)\n  Hi.\n\n0:12 - Bob\n  Hello.\n";
  assert.equal(metaOf(parse(fathom)).source, "fathom");
  const v1 = "---\nsource: x\n---\n\n**Jane** [0:05]\nHi.\n";
  const parsed = parse(v1);
  assert.equal(parsed.summary, undefined);
  assert.deepEqual(parsed.entries, [{ speaker: "Jane", seconds: 5, text: "Hi." }]);
});
