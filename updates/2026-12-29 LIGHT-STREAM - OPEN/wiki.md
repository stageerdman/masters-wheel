# LIGHT-STREAM — measurements

The real call: 27 min 40 s, 2,110,490,936 bytes (≈ 10 Mbit/s), already
about 1080p (a screen recording of a video call, with notes text on the
right). This Mac, ffmpeg 7 from Homebrew.

## Encode settings (`spike/encode.mjs run`)
All: `scale=-2:'min(1080,ih)'`, keyframe every 60 frames, AAC 128k,
`+faststart` (index first).

| Variant | Size | vs original | Encode time |
|---|---|---|---|
| original | 2,110 MB | — | — |
| `h264_videotoolbox` 2 Mbit/s | 342 MB | 16 % | 206 s |
| **`h264_videotoolbox` 3 Mbit/s** | **447 MB** | **21 %** | **208 s** |
| `h264_videotoolbox` 4 Mbit/s | 544 MB | 26 % | 207 s |
| `libx264 veryfast` 3 Mbit/s | 649 MB | 31 % | 261 s |

Text check (`spike/encode.mjs frames`, frames at 5:00 and 15:00, viewed
side by side): the notes panel ("Začátek skvělý", "Nemusíš se ptát tak moc
do detailu…"), the URL bar and the name tags read as sharply as the
original at every variant; 2 Mbit/s shows slight smearing on the face.

**Picked: hardware (VideoToolbox) 3 Mbit/s, max 4 Mbit/s** — sharp text,
headroom for motion, a fifth of the size, ~8× faster than real time and
off the CPU. These are the constants in `src-tauri/src/storage/encode.rs`.

## Time until a jump plays at 5 Mbit/s (`spike/throttled-seek.mjs`)
Every byte to the browser goes through one pacer at 5 Mbit/s (all requests
share it, and a request the browser stops reading holds up only itself, as
with TCP). WebKit, muted autoplay. "Start" = page open to playing; "new" =
jump to 50 % / 80 % of the video, far from anything loaded; "loaded" =
jump back into what the 80 % jump had buffered. Seconds until the video
plays 0.5 s past where it landed; cut off at 120 s.

| File | Start | Jump new 50 % | Jump new 80 % | Jump loaded |
|---|---|---|---|---|
| Live share page today (original, through OneDrive) | 59.6 | 54.7 | 49.9 | 8.8 |
| Original, index first, from this Mac | 52.0 | > 120 | 49.4 | > 120 |
| **Lighter copy (VT 3 Mbit/s), from this Mac** | **4.3** | **1.6** | **1.6** | **0.6** |

Live "after": NOT MEASURED YET, blocked on the user. The current build
(commit 2e77ef8) was installed with Start on 2026-12-29 02:53 local; its
log ends at "reading the sign-in from the Keychain", and the user didn't
answer the "Always Allow" request (about 50 min on 7f424e4, then 30 min
on 2e77ef8). Both shared videos are still marked for conversion
(`convert: true` in the ledger), so OneDrive still holds the 2.11 GB and
1.73 GB originals. The conversion starts once macOS Keychain access is
allowed for the installed build: it
downloads the original, encodes it, and replaces the file in OneDrive at
the same path. Re-measure then with
`node spike/throttled-seek.mjs live UU4g0UO4xcGsO5vFKAhouw`. Expect about
the local lighter-copy row plus OneDrive's ~0.4–0.5 s round trips
(SHARE-SEEK).

The original needs ~10 Mbit/s just to play, so on 5 Mbit/s it never builds
a buffer: every jump waits for tens of seconds and playback keeps
stalling. The lighter copy plays at ~2.2 Mbit/s on average and has room to
spare.
