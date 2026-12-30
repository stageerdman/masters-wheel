// The Client Resistance .txt through the exact functions the upload popup's
// two modes call: paste → transcriptFromText, drop/browse →
// transcriptFromFile with the page's staged file read. The real TS modules
// are bundled with esbuild (plain node can't resolve their extensionless
// and `@/` imports), so nothing here mirrors app code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";

async function load(entry) {
  const { outputFiles } = buildSync({
    entryPoints: [fileURLToPath(new URL(entry, import.meta.url))],
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
    logLevel: "silent",
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);
}

const { transcriptFromFile, transcriptFromText, UNREADABLE_FILE_ERROR } = await load("./importTranscript.ts");
const { parseTranscript } = await load("./index.ts");
const { scratchFilePath } = await load("../readExternalTextFile.ts");

const FIXTURE = fileURLToPath(
  new URL("../../../test-fixtures/client-resistance-txt/client-resistance.txt", import.meta.url)
);

function assertClientResistance(result) {
  assert.ok(result.ok, `import refused: ${result.error}`);
  const stored = parseTranscript(result.canonical);
  assert.equal(stored.entries.length, 89);
  assert.deepEqual([...new Set(stored.entries.map((e) => e.speaker))], ["Martin Hladeček", "Gabriela"]);
  assert.ok(stored.entries.every((e) => e.seconds !== null));
  assert.equal(stored.entries[0].seconds, 50);
}

test("paste: the file's exact text imports with speakers and timestamps", async () => {
  assertClientResistance(transcriptFromText(await readFile(FIXTURE, "utf8")));
});

test("paste: a textarea's CRLF and trailing spaces don't change the result", async () => {
  const raw = await readFile(FIXTURE, "utf8");
  assertClientResistance(transcriptFromText(`﻿${raw.replace(/\n/g, " \r\n")}`));
});

test("drop: the file read by path imports with speakers and timestamps", async () => {
  assertClientResistance(await transcriptFromFile(FIXTURE, (path) => readFile(path, "utf8")));
});

test("drop: a refused read says the file couldn't be read", async (t) => {
  t.mock.method(console, "error", () => {});
  const result = await transcriptFromFile(FIXTURE, () => Promise.reject(new Error("forbidden path")));
  assert.deepEqual(result, { ok: false, error: UNREADABLE_FILE_ERROR });
});

// Tauri's fs scope (`$DOCUMENT/Master's Wheel/**`) never matches a path part
// that starts with "." on macOS, so a hidden scratch copy is always refused.
test("drop: the scratch copy is a name the fs scope allows", () => {
  const path = scratchFilePath("Master's Wheel/default/records/2026-12-30 Call", 1767000000000);
  assert.ok(path.split("/").every((part) => !part.startsWith(".")), path);
});
