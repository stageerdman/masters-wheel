// Transcript parsing/serialization — format-agnostic on the outside
// (parseTranscript tries each known shape in turn, see formats.ts), but
// always normalizes to one canonical in-memory shape and one canonical
// on-disk shape (serializeTranscript), so every transcript on disk ends up
// timestamped the same way regardless of which tool produced it.

import { FORMAT_PARSERS, formatTimestamp, type ParsedTranscript, type TranscriptEntry } from "./formats";

export type { ParsedTranscript, TranscriptEntry, TranscriptMetaField } from "./formats";
export { formatTimestamp, parseTimestampToSeconds, UNLABELED_SPEAKER } from "./formats";
export { explainUnrecognizedTranscript } from "./unrecognized";

export function parseTranscript(raw: string): ParsedTranscript | null {
  for (const parse of FORMAT_PARSERS) {
    const parsed = parse(raw);
    if (parsed) return parsed;
  }
  return null;
}


export function serializeTranscript(parsed: ParsedTranscript): string {
  const frontmatter = parsed.meta.map(({ key, value }) => `${key}: ${value}`).join("\n");
  const body = parsed.entries
    .map((entry) =>
      entry.seconds === null
        ? `**${entry.speaker}**\n${entry.text}`
        : `**${entry.speaker}** [${formatTimestamp(entry.seconds)}]\n${entry.text}`
    )
    .join("\n\n");
  const summary = parsed.summary ? `## Summary\n\n${parsed.summary}\n\n` : "";
  return `---\n${frontmatter}\n---\n\n${summary}${body}\n`;
}

// The one import step every "upload a transcript" entry point shares
// (Performance Review's record, a Training Room Learning file): any
// supported source shape — our own, or Fathom's — in, our canonical
// on-disk text out. `null` means no known parser recognized it.
export function toCanonicalTranscript(raw: string): string | null {
  const parsed = parseTranscript(raw);
  return parsed ? serializeTranscript(parsed) : null;
}

// Which entry is playing at `time` — the last timed entry that has
// started. Untimed entries never become active. -1 before the first one.
export function activeEntryIndex(entries: TranscriptEntry[], time: number): number {
  for (let i = entries.length - 1; i >= 0; i--) {
    const seconds = entries[i].seconds;
    if (seconds !== null && time >= seconds) return i;
  }
  return -1;
}

export function speakersOf(parsed: ParsedTranscript): string[] {
  const seen = new Set<string>();
  const speakers: string[] = [];
  for (const entry of parsed.entries) {
    if (!seen.has(entry.speaker)) {
      seen.add(entry.speaker);
      speakers.push(entry.speaker);
    }
  }
  return speakers;
}

// Renames every entry spoken by `from` to `to` — used by the transcript
// UI's right-click rename, which then re-serializes and writes the result
// back to disk so the source file and the UI stay in sync.
export function renameSpeaker(parsed: ParsedTranscript, from: string, to: string): ParsedTranscript {
  if (from === to) return parsed;
  const entries: TranscriptEntry[] = parsed.entries.map((entry) =>
    entry.speaker === from ? { ...entry, speaker: to } : entry
  );
  return { ...parsed, entries };
}
