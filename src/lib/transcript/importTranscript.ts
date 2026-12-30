// The one import path every "Upload a transcript" popup uses, for both of
// its modes: pasted text goes through transcriptFromText, a dropped or
// picked file through transcriptFromFile, which reads it and hands the text
// to the same function. Pages only decide where the result is saved.

import { parseTranscript, serializeTranscript } from "./index";
import { explainUnrecognizedTranscript } from "./unrecognized";

export type TranscriptImport = { ok: true; canonical: string } | { ok: false; error: string };

export const UNREADABLE_FILE_ERROR = "Couldn't read that file.";

export function transcriptFromText(raw: string): TranscriptImport {
  const parsed = parseTranscript(raw);
  return parsed
    ? { ok: true, canonical: serializeTranscript(parsed) }
    : { ok: false, error: explainUnrecognizedTranscript(raw) };
}

// `readFile` is the page's own staged read (records/training), passed in so
// this stays free of Tauri and can be tested with the real file's bytes.
export async function transcriptFromFile(
  sourcePath: string,
  readFile: (sourcePath: string) => Promise<string>
): Promise<TranscriptImport> {
  let raw: string;
  try {
    raw = await readFile(sourcePath);
  } catch (error) {
    console.error("[transcript] transcriptFromFile: couldn't read", sourcePath, error);
    return { ok: false, error: UNREADABLE_FILE_ERROR };
  }
  return transcriptFromText(raw);
}
