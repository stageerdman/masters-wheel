# LIGHT-STREAM — update v1

## Goal
OneDrive holds exactly **one** copy of each video: a lighter streaming
version (about 1080p, a few Mbit/s, on-screen text still sharp, index at
the front). Shared reviews and in-app cloud playback stream from it, so a
jump plays fast even on a ~5 Mbit/s link. The original stays on this Mac in
Backup (and in Smart while the video is recent). A video that leaves this
Mac (Always in cloud, or Smart after 14 days) keeps only the lighter copy;
Settings says so in one line.

## Why
`updates/2026-12-28 SHARE-SEEK - OPEN/update v1.md` ("User report"): the
27-min call is 2.11 GB ≈ 10 Mbit/s. Each jump must buffer a few seconds of
it, so below ~10 Mbit/s a jump takes tens of seconds. Serving can't fix
that; a lighter file can.

## Design (decided)
- **Encode before upload** (new `storage/encode.rs`, ffmpeg via
  `util::resolve_binary`, settings picked by measuring — phase 1). Output
  goes to app data `onedrive/streams/<space>-<record>.mp4`, never into the
  user's record folder.
- **Ledger** (`model.rs`): `Video.stream: Option<StreamCopy { size,
  source_size }>` (the encoded file ready to send) and `Receipt.source_size:
  Option<u64>` (`None` = an old receipt of an uploaded original; serde
  default, so old ledgers load).
- **Policy** (`policy.rs`): a cloud copy is *current* when
  `receipt.source_size == Some(video.size)`. On this Mac and not current →
  `Encode` (stream missing or made from another size) then `Upload`. Offload
  only when current. Off this Mac + `convert` requested + room → `Download`
  the original, which then takes the on-Mac path (encode → replace →
  offload in Always in cloud).
- **Upload** sends the stream file (size = `stream.size`) to the same cloud
  path, replacing the original in place, so the item id and existing share
  links stay. Check/offload compare against `stream.size`; offload also
  requires the local file's size to equal `receipt.source_size`.
- **Existing videos**: all 151 in the real ledger are cloud-only originals.
  On-Mac ones migrate by themselves (rule above). Cloud-only ones are
  replaced **when next shared** (share publish sets `convert`), so nothing
  downloads 151 originals at once.
- **Worker**: the faststart plan is cached per link; a replaced file must
  not reuse it. Key/validate the plan by the file's size (or etag).
- **No freeze, visible progress**: encoding runs on the storage worker
  thread (never the UI thread); ffmpeg `-progress` feeds a percentage into
  the existing upload status line ("Preparing a lighter copy… 40 %").

## Roadmap
1. **Measure and pick settings** — spike in this folder on the real 27-min
   call: `h264_videotoolbox` vs `libx264`, 1080p at 2/3/4 Mbit/s; size,
   encode time, text sharpness (frame crops). Record in `wiki.md`.
   Tests: n/a (spike).
2. **Encoder module** — `storage/encode.rs`: build args (pure), run ffmpeg
   with progress parsing (pure parser). Tests: args, progress parser.
3. **Ledger + policy + engine** — `StreamCopy`, `source_size`, `Encode`
   step, upload from the stream file, offload rule, `convert` flag.
   Tests: policy and engine tests for new videos, migration of on-Mac
   originals, offload refused for an old receipt, convert-on-share path.
4. **Status + Settings line** — encode progress in the upload status; one
   line in Settings › Storage. Tests: panel text.
5. **Share + Worker** — share publish requests `convert`; Worker plan cache
   keyed by size. Tests: worker test for a replaced file.
6. **Measure live and ship** — convert the real 27-min call, before/after:
   file size; time to a playing jump on a throttled ~5 Mbit/s link, into
   loaded and not-yet-loaded parts. `npm run test:all`, Start works, push,
   `npm run share:deploy`.

## Status — 2026-12-29
- Phase 1: measured (`wiki.md`). Picked VideoToolbox 3 Mbit/s (max 4):
  447 MB instead of 2,110 MB, 3.5 min to encode, text as sharp.
- Phase 2: `storage/encode.rs` (args, ffmpeg `-progress` parser), tested.
- Phase 3: `Encode` step, `StreamCopy`, `source_size`, `convert`. If the
  encode fails or isn't lighter, the original goes up (backup comes
  first). The lighter copy is deleted once OneDrive confirms it. A video
  brought home from OneDrive brings home the lighter copy, which then
  counts as the video. Tests (`fake_encoder.rs`): new uploads, migrating
  an old original on this Mac, converting a cloud-only one when shared,
  encoder failing / not lighter, a lost lighter copy made again.
- Phase 4: the cloud status shows "Preparing a lighter copy for
  streaming… N %" (the ring waits for the upload); Settings › Storage:
  "OneDrive keeps a lighter 1080p copy for streaming and sharing. Videos
  that leave this Mac keep only that copy."
- Phase 5: Share (and, at launch, every existing share) asks storage to
  replace an old original. The upload replaces the file at the same
  OneDrive path (`conflictBehavior: replace`), so links stay; the Worker
  already drops a cached index when the file under a link changes
  (`worker.test.mjs`: "a file replaced under the same link…").
- Phase 6: throttled numbers in `wiki.md`.
