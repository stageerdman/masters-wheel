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

## Date parsing
Czech "června" (June) shares a stem with "červenec" (July); the June stem is
matched first. Covered by a test.
