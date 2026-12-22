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

### Phase 4 — diarization on a real mixed-track recording (done)
- `proof/diarize-real.mjs` runs transcribe.rs's single-track path step
  for step (ffprobe track count → ffmpeg with the same RNNoise filter and
  SPEECH_MP3_ARGS → scribe_v2 with `diarize=true` → same token parsing)
  and feeds the words to the app's own `tracksToDialogueEntries`. Audio,
  raw response and transcript stay in `proof/scratch/` (gitignored).
- Recording: Closer training "Diagnostická konzultace zdarma s koučem
  Muž 2.0" (47 min, one mono audio track: a coach selling to a prospect).
- Result: ElevenLabs found 2 voices (speaker_0, speaker_1). 306 turns:
  Speaker 1 153 turns / 2034 words (the coach: frames the call, asks
  "co je ten hlavní důvod…", "je to pokaždé…", summarises, closes),
  Speaker 2 153 turns / 2637 words (the prospect: describes the problem,
  objects, says goodbye). Spot checks at 0–2 min, 20–21 min and 46–47 min:
  every line sits with the right person.

### Regenerate keeps the rest of the record (checked in code)
- ⟳ Regenerate → `openGenerateTranscriptFor` → `startGenerateTranscript`;
  on success it calls only `writeTranscript` (`transcript.md`,
  PerformanceReview.script.ts:542-556). Scorecard and question analysis
  are written only from their own buttons (:915, :920); notes only from
  the notes editor (:364). The storage layer touches only the video and
  its `.webloc`.
- `proof/record-fingerprint.mjs` fingerprints a record. Alina today:
  `question_analysis.json 83d1571585051bb3`, `scorecard.json
  78be3ea1bdfd07de`, `user_notes.md 5317a33c7310ad40`, `meta.json
  a9156bdfb4e0fb36`, `transcript.md ae013f844589868f` (Speaker 1 only).
  After Regenerate only the transcript line may change (meta.json may
  change too: the app bumps `openCount` each time the call is opened).

## Known limits
- Alina's own transcript is still all "Speaker 1". Its video is only in
  OneDrive. The OneDrive sign-in is in the user's Keychain, and the
  records folder is read-only for agents. So re-running it is a user
  step (raised with Pixel): open the call, Transcript → ⟳ Regenerate.
  The app downloads the video first, then splits the voices the same way
  as Phase 4.
- `next build` sometimes stops once with a Next.js security notice
  ("SecurityFatalError"); running it again continues. Upgrading Next.js
  removes it.
