# Update v1 — the AI opens every call, not an empty record

## Goal
The AI could not analyze "Alina - Roleplay": `get_performance_review`
came back empty every time (no meta, notes or transcript), while
`search_performance_reviews` found the transcript fine. Done = the AI
opens that record whole, and no other call on the account can fail the
same silent way.

## Root cause
`get_performance_review` joined the model's `record_id` straight onto
the records root and read each file with `.ok()`. If that exact folder
name didn't exist, every read failed quietly and the tool answered `{}`
— "success, nothing here". The model has no way to tell that apart
from an empty record, so it gives up.

The record_id is the folder name, made from the original video file
name (`src/lib/records/index.ts` → `slugify`), and the title shown to
the user is edited separately. So the id the model sends back can miss
the folder byte-for-byte in ways nobody can see:
- macOS file names carry U+202F (narrow no-break space, e.g. "1.00.00 PM"
  in screen recordings) or U+00A0; the model echoes a plain space.
- Decomposed (NFD) diacritics from Finder vs. composed (NFC) from the
  model.
- En/em dashes vs. "-", doubled spaces.
- The model passes the title ("Alina - Roleplay") instead of the id.

Search never had this problem because it walks the folders itself and
never takes an id in.

Unknown `documents` names (e.g. "all") were dropped the same silent
way and also produced `{}`.

## Roadmap
### Phase 1 — resolve the record, fail loudly (done)
- New `mcp/tools/record_lookup.rs`: `resolve(root, requested)` tries the
  exact folder first, then a unique match on a normalized key (NFC,
  every Unicode space → one plain space, dash variants → "-", case-
  insensitive) against each folder name and each meta.json title.
- No match, or an ambiguous one → a specific error that names the
  candidates and tells the model to use a record_id exactly as listed.
- Unknown document names → an error listing the valid ones; an empty
  list means "all".
- `server.rs` returns those errors as tool text and marks the resolved
  id as read.
- Tests: exact id, U+202F/NBSP id, NFD id, en-dash id, title instead of
  id, ambiguous title, missing record, unknown document, empty list.

### Phase 2 — check every call on the account (done)
- The lookup runs over the real records folders, so the same tests
  cover every record shape; the fallback only engages when the exact
  path misses, so records that already worked are unaffected.
- Tests: `npm run test:all` green.

## Status
- Phase 1 and 2 shipped on branch
  `studio/find-and-fix-why-the-ai-gets-an-empty-re-fcb12eec`.
- Not verified against the live "Alina - Roleplay" folder from this
  session: the records live in `~/Documents/Master's Wheel`, which this
  agent cannot read. The fix does not depend on knowing which variant
  it is — every variant above now resolves or returns a clear error.

### Phase 3 — proof on the real call (done)
- Real folder: `Closer/records/2026-12-21 RolePlay   DealMakers
  2026⧸12⧸18 18 34 CET<NBSP>– Recording [1d3FCfuW…]`. The user's chat
  tagged it with a plain space instead of the no-break space: that was
  the empty `{}`. Regression test: `no_break_space_before_en_dash_matches_plain_space`.
- `proof/probe-mcp.mjs`: the built binary as MCP server, asked with the
  plain-space id, returns meta, notes (1039 chars), transcript
  (30344 chars, paginated) and 36 questions.
- `proof/ask-review.mjs`: `claude -p` with the same flags and prompt
  framing as assistant.rs, the user's agent (Lukas AI) and the user's
  own Czech ask. The model read the full transcript (2 pages) and wrote
  an 8000-char review (not committed: it quotes a private call): scorecard, verdict, wins, fixes with quotes
  and timestamps, missed moment, action steps. It told Alina (closer)
  and Šárka (prospect) apart from the content.
- Start: `npm run app:start` installed and launched build ee8c2f0
  (app.log `build: commit ee8c2f0`).

## Known limits
- The stored transcript is still all "Speaker 1": it was made before the
  diarization fix. The video (hero.mp4, 232 MB) is only in OneDrive, and
  the records folder is read-only for agents, so it can't be re-made
  from here. In the app: open the call, Transcript → ⟳ Regenerate. The
  app downloads the video first (CLOUD-VIDEO-DOWNLOAD), then the new
  single-track diarization splits the voices.
- `next build` sometimes stops once with a Next.js security notice
  ("SecurityFatalError"); running it again continues. Upgrading Next.js
  removes it.
