// Run with `npm test` (node's built-in runner; Node strips the .ts types).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tracksToDialogueEntries, voiceWordsToDialogueEntries } from "./dialogue.ts";

const word = (text, start, speakerId = null, leadSpace = true) => ({ text, start, end: start + 0.3, leadSpace, speakerId });

// The Alina - Roleplay shape: one mixed audio track, two voices diarized.
const mixedCall = [
  word("Ahoj", 0.0, "speaker_0", false),
  word("Šárko,", 0.4, "speaker_0"),
  word("slyšíme", 0.8, "speaker_0"),
  word("se?", 1.2, "speaker_0"),
  word("Mhm.", 2.5, "speaker_1", false),
  word("Ano,", 3.0, "speaker_1"),
  word("v", 3.4, "speaker_1"),
  word("pohodě.", 3.8, "speaker_1"),
];

// Regression: every line of a single-track call came back as "Speaker 1".
test("a single mixed track is split into one speaker per detected voice", () => {
  const entries = tracksToDialogueEntries([{ index: 0, name: "Speaker 1", words: mixedCall }]);
  assert.deepEqual(entries, [
    { speaker: "Speaker 1", seconds: 0, text: "Ahoj Šárko, slyšíme se?" },
    { speaker: "Speaker 2", seconds: 2.5, text: "Mhm. Ano, v pohodě." },
  ]);
});

test("a one-voice track keeps the name the user gave it", () => {
  const words = mixedCall.slice(0, 4).map((w) => ({ ...w, speakerId: "speaker_0" }));
  const entries = tracksToDialogueEntries([{ index: 0, name: "Alina", words }]);
  assert.deepEqual(entries.map((e) => e.speaker), ["Alina"]);
});

test("multi-track words without speaker ids still label by track", () => {
  const entries = tracksToDialogueEntries([
    { index: 1, name: "Alina", words: mixedCall.slice(0, 4).map((w) => ({ ...w, speakerId: null })) },
    { index: 2, name: "Šárka", words: mixedCall.slice(4).map((w) => ({ ...w, speakerId: null })) },
  ]);
  assert.deepEqual(entries.map((e) => e.speaker), ["Alina", "Šárka"]);
});

test("an unlabeled word stays with the voice before it", () => {
  const words = [...mixedCall.slice(0, 2), { ...mixedCall[2], speakerId: null }, ...mixedCall.slice(3)];
  const entries = tracksToDialogueEntries([{ index: 0, name: "Speaker 1", words }]);
  assert.deepEqual(entries.map((e) => e.speaker), ["Speaker 1", "Speaker 2"]);
  assert.equal(entries[0].text, "Ahoj Šárko, slyšíme se?");
});

test("voice training with recognition labels even a lone voice as Speaker N", () => {
  const entries = voiceWordsToDialogueEntries(mixedCall.slice(0, 4), true);
  assert.deepEqual(entries.map((e) => e.speaker), ["Speaker 1"]);
});
