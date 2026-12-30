# CALL-NOTES-TRANSCRIPT — update v1

## Goal
Import Markdown call notes (a title with the date, an owner · length line,
a summary section and a timestamped transcript section) on a call, in any
heading language:

```
# Záznam hovoru — 28. decembra 2026
**Martin · 33:16**
## Zhrnutie
<summary paragraph>
## Prepis
**[0:27] Martin Hladeček:** text
**[0:49] jozef:** text
```

## Where transcripts come in today
Every upload (Performance Review's upload modal: file, drop or paste; Training
Room's Learning file) goes through `transcriptFromText` / `transcriptFromFile` in
`src/lib/transcript/importTranscript.ts`, which tries the parsers in
`src/lib/transcript/formats.ts` and writes canonical `transcript.md`. The
scorecard, question analysis, client card, Victory Wall, the MCP tools and the
share page all read that file — so the summary travels with it.

## Phased roadmap
1. **Parser** — `src/lib/transcript/callNotes.ts`: find sections by structure
   (the `##` section that holds `**[t] Name:**` lines is the transcript; the
   first non-empty section before it is the summary), parse the title date
   (en/sk/cs month names, numeric dates), the owner · length line, every line
   into `{seconds, speaker, text}`. Owner picks the salesperson
   (`Martin` → `Martin Hladeček`). Register it in `FORMAT_PARSERS` after v1.
   Tests: the sample, h:mm:ss, no summary, CRLF, lowercase names, diacritics,
   English headings; existing format tests stay green.
2. **Canonical summary** — `ParsedTranscript.summary`; the canonical file
   writes it as a `## Summary` block before the first speaker, and v1 reads it
   back, so renames keep it. Meta adds `title`, `date`, `owner`, `duration`,
   `salesperson` to the frontmatter the AI reads.
3. **UI** — the Transcript element (app and share page) shows the summary
   above the lines; lines still seek the video on click.
4. **Proof** — build the app Start opens, import the sample on a call, check
   speakers, summary and timestamp jumps. Push.

## Status
- [x] Phase 1 — 12 tests in `callNotes.test.mjs`; all 214 JS + 176 Rust tests pass.
- [x] Phase 2
- [x] Phase 3 — `Transcript/children/TranscriptSummary`.
- [~] Phase 4 — the app Start opens builds and installs cleanly with this
  change. The import click, summary display and line-jump were not
  click-verified (no way to drive the native file dialog from here); the
  jump reuses the unchanged `SpeakerTranscript` seek with each line's start
  time, which the parser tests cover.
