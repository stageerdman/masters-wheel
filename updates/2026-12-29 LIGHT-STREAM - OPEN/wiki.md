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
| **Tim, 27 min, lighter copy (`UU4g0UO4xcGsO5vFKAhouw`)**, run 1 | 5 | 33.4 | **4.9** | **4.0** | 0.6 |
| same, run 2 | 5 | 8.5 | **7.9** | **7.9** | 0.6 |

Jumps on both live pages went from ~50 s to 3–8 s. Start is still slow for
the 2-hour call, and it follows bandwidth (8 s at 50 Mbit/s): the browser
first loads the whole faststart index, which is tens of MB for 2 h. A
fragmented MP4 would remove that wait (follow-up, not done here). Start
also varies a lot run to run (Tim 33 s, then 8.5 s): OneDrive's first
answer to the share download is slow some of the time.

Tim's call: original 2,110,490,936 bytes, encoded 01:08:54–01:28:25 log
time (download ~15 min, encode ~4 min), lighter copy 385,833,629 bytes
(18 %), confirmed 01:35:50. Receipt keeps `sourceSize` 2,110,490,936,
`convert` is false, and the item id is unchanged
(`…!s45c18130351940c1ba84e46279d3d18f`): the upload went to the original's
own path with `conflictBehavior: replace`, so the item that held 2.11 GB now
holds the 385 MB copy.

#### Why Tim looked stalled (it wasn't)
From `logs/app.log`: Tim's first download failed at 00:23:47 (size
mismatch) with a retry in 10 s. The engine runs one job at a time, so
Petr's whole job went first (download, encode, upload, offload:
00:24–01:08:54). Tim's retry download then ran 01:08:54–01:24:27. The
Download step logged nothing until it finished, so for 15 minutes the log
looked dead. The engine was working the whole time; no wake-up bug. Fix:
the engine now logs "Download started (N bytes)" / "Encode started" when a
long step begins (`engine.rs` `take_job`).

#### Does each folder hold only the lighter copy?
The cloud path comes from the video record alone (`layout.rs`
`cloud_path`: `<space>/Performance Reviews/<yyyy-mm>/<record>.<ext>`), and
the upload replaces whatever is at that path, so one video can only ever
have one file in OneDrive. Tim: same item id, new size (above). Petr: new
item id at the same path, meaning OneDrive swapped the item out.
`src-tauri/src/onedrive/folder_spike.rs` lists the folders for real
(`SPIKE_FOLDERS=… npm run test:rust -- folder_spike -- --ignored
--nocapture`). It has not run yet: the test binary is a new program to
macOS, so it waits on a Keychain prompt for the OneDrive sign-in, and two
tries (01:40, 01:45 log time) timed out with nobody there to click Allow.
Until it runs, the proof is the fixed path plus replace-on-upload above. Note: OneDrive keeps
earlier versions of a replaced file in its version history; those may
count toward the storage quota until OneDrive trims them.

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
