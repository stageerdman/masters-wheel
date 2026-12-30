# CALL-NOTES-TRANSCRIPT — wiki

## Sections are found by shape, not by heading words
The transcript section is the `##` section that holds `**[t] Name:**` lines;
the summary is the first non-empty section before it. "Zhrnutie/Prepis",
"Shrnutí/Přepis" and "Summary/Transcript" all work with no word list.

## Salesperson from the owner line
`**Martin · 33:16**` → the first speaker whose first name matches `Martin`
(case- and diacritic-insensitive) becomes `salesperson:` in the frontmatter.
No owner line → no salesperson meta is written.

## Summary lives inside transcript.md
Written as a `## Summary` block before the first speaker and read back by the
v1 parser, so renames and re-saves keep it, and every reader of
`transcript.md` (AI tools, scorecard, Victory Wall, share page) gets it free.

## Risk
Victory Wall's verbatim check reads the whole file, so a "win" quoted from the
summary text (not a speaker line) could pass it.

## Plain .txt exports (2026-12-30)
"Martin Hladecek - Client Resistance - Transcript.txt" was refused as "not
supported": UTF-8, no BOM, LF — the picker and file read were fine. Its lines
are `[0:50] Martin Hladeček: text` with no bold, no headings, no summary, so
no parser matched. The call-notes parser now takes plain lines too (speaker =
text up to the first colon, ≤ 80 chars). A file that still fails gets a reason
(`unrecognized.ts`: not UTF-8 / empty / no timestamped speaker lines). The
real file is the regression fixture in `test-fixtures/client-resistance-txt/`.

## Date parsing
Czech "června" (June) shares a stem with "červenec" (July); the June stem is
matched first. Covered by a test.
