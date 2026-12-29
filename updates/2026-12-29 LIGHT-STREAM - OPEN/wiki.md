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

### Live, after the app converted a shared video (build 2e77ef8)
The second shared call (Petr, ~2 h, original 1,731,032,769 bytes): the app
downloaded the original from OneDrive, encoded it (≈ 18 min on this Mac),
uploaded only the lighter copy (1,021,855,367 bytes, 59 %; this call's
original is already low-bitrate, so it shrinks less than the 27-min one)
and confirmed it. The ledger receipt keeps `source_size` 1,731,032,769; the
share followed the new item on its own (`shares.json` itemId), and the
local original was offloaded.

| Live share page | Mbit/s | Start | Jump new 50 % | Jump new 80 % | Jump loaded |
|---|---|---|---|---|---|
| Tim, 27 min, still the original (`UU4g0UO4xcGsO5vFKAhouw`) | 5 | 59.2 | 54.1 | 51.3 | 0.6 |
| **Petr, ~2 h, lighter copy (`Tr7VfFZwffbaRjV8aBuu7w`)**, run 1 | 5 | 46.0 | **5.9** | **3.0** | 0.6 |
| same, run 2 | 5 | 28.0 | **7.1** | **3.9** | 0.6 |
| same | 50 | 8.1 | 3.1 | 1.4 | 0.6 |

Jumps on the live page went from ~50 s to 3–7 s. Start is still slow for
this 2-hour call, and it follows bandwidth (8 s at 50 Mbit/s): the browser
first loads the whole faststart index, which is tens of MB for 2 h. A
fragmented MP4 would remove that wait (follow-up, not done here).

Tim's conversion didn't finish in this run: the first download try ended
"downloaded size doesn't match OneDrive's" with no sizes. The message now
names both sizes; the app retries by itself.

What held the live run up:
1. macOS Keychain: the app is ad-hoc signed, so each rebuild is a "new"
   app and macOS asks for Keychain access again ("Always Allow"). A stable
   signing identity would end that.
2. Disk: in Always in cloud, a video only comes home with more than 1 GB
   left after it (room.rs). The Mac had 224 MB free (my own spike mp4s);
   with those deleted the download started after a relaunch. The engine
   doesn't re-plan when disk space frees up by itself until it's next woken.

The original needs ~10 Mbit/s just to play, so on 5 Mbit/s it never builds
a buffer: every jump waits for tens of seconds and playback keeps
stalling. The lighter copy plays at ~2.2 Mbit/s on average and has room to
spare.
