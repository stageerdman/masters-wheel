# Wiki — AI record lookup

## Lessons
- A tool must never answer `{}` for an id it couldn't find. To the model,
  "empty" reads as "this record has nothing in it", so it gives up instead
  of retrying. Missing or ambiguous ids return an error that says what to
  send instead.
- Never `.ok()` away a file read keyed on input from the model: a wrong
  path and an empty file look the same afterwards.
- APFS is case- and normalization-insensitive, so `path.exists()` can be
  true for an id that is not the folder's real name. Resolve to the real
  folder name (`record_lookup::resolve`) before using the id as a key
  (e.g. marking it read).
- Record ids come from the video file name, which on macOS often carries
  U+202F / U+00A0 spaces and NFD diacritics. The model echoes plain ASCII.
  Match on a normalized key, but only after the exact path misses.
