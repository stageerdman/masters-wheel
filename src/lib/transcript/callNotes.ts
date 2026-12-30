// Markdown call notes: a title with the call date, an owner · length line,
// a summary section and a transcript section of timestamped speaker lines.
//
//   # Záznam hovoru — 28. decembra 2026
//   **Martin · 33:16**
//   ## Zhrnutie
//   Summary paragraph…
//   ## Prepis
//   **[0:27] Martin Hladeček:** text
//   **[1:02:49] jozef:** text
//
// Heading words differ per language, so sections are found by structure,
// never by name: the section holding the speaker lines is the transcript,
// the first non-empty `##` section before it is the summary. Every part
// but the speaker lines is optional, and those may come unbolded — a bare
// `.txt` of `[0:27] Martin Hladeček: text` lines is the same transcript.

import type { ParsedTranscript, TranscriptEntry, TranscriptMetaField } from "./formats.ts";
import { parseCallDate } from "./callDate.ts";
import { parseTimestampToSeconds } from "./timestamp.ts";

const TIME = String.raw`\d{1,2}(?::\d{2}){1,2}`;
// `**[0:27] Name:** text` — the colon may also sit outside the bold.
const BOLD_SPEAKER_LINE = new RegExp(String.raw`^\*\*\[(${TIME})\]\s*(.+?)(?::\*\*|\*\*\s*:)\s*(.*)$`);
// The same line exported as plain text: `[0:27] Name: text` — the name ends
// at the first colon, so a colon inside the spoken text stays text.
const PLAIN_SPEAKER_LINE = new RegExp(String.raw`^\[(${TIME})\]\s*([^:\[\]*\n]{1,80}?)\s*:\s*(.*)$`);

// Both shapes share their groups: 1 = time, 2 = speaker, 3 = text.
function matchSpeakerLine(line: string): RegExpMatchArray | null {
  return line.match(BOLD_SPEAKER_LINE) ?? line.match(PLAIN_SPEAKER_LINE);
}
// `**Martin · 33:16**` — owner name, a separator, the call length.
const OWNER_LINE = new RegExp(String.raw`^\*\*(.+?)\s*[·•|,–—-]\s*(${TIME})\s*\*\*$`);
const HEADING = /^(#{1,6})\s+(.*?)\s*#*$/;

type Section = { level: number; heading: string; lines: string[] };

// Lines before the first heading form a headless section (level 0).
function splitSections(lines: string[]): Section[] {
  const sections: Section[] = [{ level: 0, heading: "", lines: [] }];
  for (const line of lines) {
    const heading = line.match(HEADING);
    if (heading) sections.push({ level: heading[1].length, heading: heading[2], lines: [] });
    else sections[sections.length - 1].lines.push(line);
  }
  return sections;
}

// Wrapped lines (no timestamp of their own) continue the line above them.
function parseEntries(lines: string[]): TranscriptEntry[] {
  const entries: TranscriptEntry[] = [];
  for (const line of lines) {
    const match = matchSpeakerLine(line);
    const seconds = match ? parseTimestampToSeconds(match[1]) : null;
    if (match && seconds !== null) {
      entries.push({ speaker: match[2].trim(), seconds, text: match[3].trim() });
    } else if (entries.length > 0 && line.trim()) {
      const last = entries[entries.length - 1];
      last.text = [last.text, line.trim()].filter(Boolean).join(" ");
    }
  }
  return entries;
}

// Paragraph breaks kept, line-end padding (Markdown's two-space break) dropped.
function sectionText(section: Section): string {
  return section.lines
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function plain(name: string): string {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

// The owner named on the header line is the salesperson: "Martin" picks
// "Martin Hladeček" (and "Martin Hladeček" picks a speaker written "Martin").
export function findSalesperson(owner: string, speakers: string[]): string | null {
  const wanted = plain(owner);
  if (!wanted) return null;
  const sameWords = (a: string, b: string) => a === b || a.startsWith(`${b} `);
  return speakers.find((speaker) => sameWords(plain(speaker), wanted) || sameWords(wanted, plain(speaker))) ?? null;
}

function uniqueSpeakers(entries: TranscriptEntry[]): string[] {
  return [...new Set(entries.map((entry) => entry.speaker))];
}

type Header = { title: string | null; owner: string | null; duration: string | null };

function readHeader(sections: Section[]): Header {
  const title = sections.find((section) => section.level === 1)?.heading || null;
  const ownerMatch = sections
    .flatMap((section) => section.lines)
    .map((line) => line.trim().match(OWNER_LINE))
    .find(Boolean);
  return { title, owner: ownerMatch?.[1].trim() ?? null, duration: ownerMatch?.[2] ?? null };
}

function buildMeta(header: Header, salesperson: string | null): TranscriptMetaField[] {
  const date = header.title ? parseCallDate(header.title) : null;
  const fields: Array<[string, string | null]> = [
    ["source", "call-notes"],
    ["title", header.title],
    ["date", date],
    ["owner", header.owner],
    ["duration", header.duration],
    ["salesperson", salesperson],
  ];
  return fields.filter((field): field is [string, string] => Boolean(field[1])).map(([key, value]) => ({ key, value }));
}

export function parseCallNotes(raw: string): ParsedTranscript | null {
  const sections = splitSections(raw.replace(/^﻿/, "").split(/\r?\n/));
  const transcriptIndex = sections.findIndex((section) => section.lines.some((line) => matchSpeakerLine(line.trim())));
  if (transcriptIndex === -1) return null;
  const entries = parseEntries(sections[transcriptIndex].lines.map((line) => line.trim()));
  if (entries.length === 0) return null;

  const before = sections.slice(0, transcriptIndex);
  const summary = before.filter((section) => section.level >= 2).map(sectionText).find(Boolean) ?? null;
  const header = readHeader(before);
  const salesperson = header.owner ? findSalesperson(header.owner, uniqueSpeakers(entries)) : null;
  return { meta: buildMeta(header, salesperson), entries, summary };
}
