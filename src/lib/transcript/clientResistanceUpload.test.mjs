// User-test gate check: the Client Resistance .txt goes through the same
// steps the upload uses (parse → store in canonical shape → read back), and
// the stored text reads back with both speakers and every timestamp intact.
// index.ts can't be loaded by plain node (extensionless imports), so the
// store step mirrors serializeTranscript there.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { FORMAT_PARSERS, formatTimestamp } from "./formats.ts";

const parse = (raw) => FORMAT_PARSERS.map((p) => p(raw)).find(Boolean) ?? null;
const store = (parsed) => {
  const fm = parsed.meta.map(({ key, value }) => `${key}: ${value}`).join("\n");
  const body = parsed.entries
    .map((e) => (e.seconds === null ? `**${e.speaker}**\n${e.text}` : `**${e.speaker}** [${formatTimestamp(e.seconds)}]\n${e.text}`))
    .join("\n\n");
  const summary = parsed.summary ? `## Summary\n\n${parsed.summary}\n\n` : "";
  return `---\n${fm}\n---\n\n${summary}${body}\n`;
};

const raw = readFileSync(
  new URL("../../../test-fixtures/client-resistance-txt/client-resistance.txt", import.meta.url),
  "utf8"
);

test("upload step: Client Resistance .txt is stored and reads back intact", () => {
  const first = parse(raw);
  assert.ok(first, "upload would say it can't read the file");
  const back = parse(store(first));
  assert.equal(back.entries.length, 89);
  assert.deepEqual([...new Set(back.entries.map((e) => e.speaker))], ["Martin Hladeček", "Gabriela"]);
  assert.ok(back.entries.every((e) => e.seconds !== null));
  assert.deepEqual(back.entries, first.entries);
});
