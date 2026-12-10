# ONEDRIVE — wiki

Durable decisions and lessons. The roadmap and live status live in
`update v1.md`.

## Where the code lives
- `src-tauri/src/onedrive/`: one file per job. `pkce.rs` (verifier and
  challenge), `auth.rs` (authorize URL, token request and response),
  `loopback.rs` (the one-shot `http://localhost:<port>` redirect listener),
  `curl.rs` (runs curl with its config on stdin), `graph.rs` (app-folder
  calls: `me`, `special/approot`, create folder), `token_store.rs`
  (Keychain), `session.rs` (in-memory access token plus refresh),
  `commands.rs` (the Tauri commands the webview calls), `error.rs`.
- `src-tauri/src/storage/`: the video storage engine. `model.rs` (Video,
  Mode), `policy.rs` (pure: video + conditions → next step), `ledger.rs`
  (persisted state + reconcile with a disk scan), `scan.rs`, `layout.rs`
  (cloud paths, mirrors layout.ts), `room.rs` (free-space rules),
  `cloud.rs` (the `Cloud` trait + Graph implementation + error sorting),
  `engine.rs` (plans the next job, applies results), `work.rs` (runs a
  job: upload chunk, check, offload, download, delete), `service.rs`
  (worker thread, Tauri state), `status.rs` (what the UI reads),
  `commands.rs`. Tests: `engine_tests.rs` with `fake_cloud.rs`.
- `src/lib/onedrive/`: `layout.ts` (folder paths and manifest, pure),
  `storage.ts` (storage command wrappers) and `index.ts` (sign-in
  wrappers; connect/disconnect wake the storage engine).
- UI: `src/elements/Settings/children/StoragePanel/`.

## Decisions
- **Rust owns tokens.** The webview only ever sees
  `{ configured, connected, account }`. Microsoft only allows cross-origin
  token redemption for SPA registrations, so a desktop public client must
  redeem in native code anyway.
- **curl, secrets on stdin.** Auth codes, refresh tokens and bearer tokens
  go in as a curl `--config -` on stdin, never in argv (`ps` would show
  them). Config values are escaped by `curl.rs`, which has its own tests.
- **App folder only** (`Files.ReadWrite.AppFolder`). It's least privilege,
  needs no folder picker, and OneDrive names the folder after the Azure
  app registration, not after anything in our code.
- **Layout**: `<Space>/<Section>/<YYYY-MM>/` plus `manifest.json` at the
  app-folder root. Connecting creates the Space and section folders. Month
  folders come with the first upload (phase 2).
- **Space renames.** Videos are keyed by Space id + record id, and an
  uploaded video is found again by its OneDrive item id, so renaming a
  Space never loses one. New uploads after a rename go under the new
  folder name.
- **The one safety rule.** A local copy is deleted only when the video has
  a receipt, a fresh check says OneDrive's copy has the same size, the
  video isn't open, and we're online. Every mode goes through
  `policy::next_step`, so the rule lives in one place; a changed local
  file loses its receipt and is uploaded again.
- **Streaming = 302.** The media server redirects a missing hero file to
  OneDrive's pre-signed download URL. No proxy, no cache to evict, and
  Range requests work.
- **One mode for the app**, not per Space (simpler; nobody asked for
  per-Space modes).

## Lessons and gotchas
- **"OneDrive is missing from the app" was a stale build, not the code.**
  `~/.cargo/config.toml` points every checkout at one shared Cargo target,
  so the `.app` there was whichever worktree built last, and
  `/Applications/Master's Wheel.app` hadn't been reinstalled since early
  November. Fix: `app:build` pins `CARGO_TARGET_DIR` to this checkout's
  `src-tauri/target`; `.project`'s `run: npm run app:start` builds, installs
  to /Applications and opens that copy (scripts/app-bundle.mjs). Also: the
  video-list status line is hidden by design until OneDrive is connected
  (SPEC 6.2), so a never-connected user only sees Settings › Storage.
- **It came back (Dec 2026): "no Share icon by the cloud".** Share v2 was
  on main, but Start in another worktree whose branch was cut before it
  installed its older build over /Applications (app.log's `build: commit`
  line named the side-branch commit). Fix: `scripts/build-freshness.mjs`
  checks whether HEAD is missing commits from `main`/`origin/main`; if so,
  `app-bundle.mjs install` refuses and `launch` opens the checkout's own
  bundle without touching /Applications. To find what's installed, read
  the newest `build: commit` line in the app data's `logs/app.log`.
- **Keychain prompts on rebuilds.** The app is unsigned, so every rebuild
  is a "new" app to the Keychain, and macOS asks once to allow access to
  the stored item. That's expected in development, not a bug.
- **Redirect port: 38291, else any free port.** The first choice, a fixed
  47821, clashed with the app itself: `media_server.rs` binds
  `127.0.0.1:47821` at launch, so every sign-in failed with "Another
  program is using port 47821". The loopback now tries `PREFERRED_PORT`
  (38291, below macOS's 49152+ ephemeral range) and falls back to an
  OS-assigned free port, so a busy port can't block sign-in and the
  `portBusy` error is gone. This works because, for a Mobile and desktop
  registration, Microsoft ignores the port of an `http://localhost`
  redirect URI (RFC 8252 loopback rule); the registered
  `http://localhost:47821` matches every port. Host (`localhost`, not
  `127.0.0.1`) and path (none) must still match. The listener closes when
  `Loopback` drops, on success, failure, timeout or cancel; a test rebinds
  the same port to prove it. Lesson: grep the code for a port before
  picking one.
- **The client ID ships in the build** (`auth::CLIENT_ID`). It's a public
  client ID, not a secret. `.env` is read from the folder the app was
  built in, so a `.env`-only ID vanished from builds made anywhere else.
  `ONEDRIVE_CLIENT_ID` still overrides it for a different registration.
- **Personal accounts only → `/consumers`.** The registration allows
  personal Microsoft accounts only. On `/common` Microsoft refuses every
  token request for it (AADSTS9002331, "use the /consumers endpoint"),
  so `auth::AUTHORITY` is `/consumers`. Widen the registration to work
  accounts too and it can go back to `/common`.
- **"OneDrive keeps signing me out" was an expired upload link.** An upload
  stopped half-way (471 MB) and sat for days; OneDrive drops idle upload
  sessions, and the dead pre-signed session URL answered 401. `cloud.rs`
  sorted every 401 as `SignedOut`, so each run signed the user out seconds
  after connecting, and reconnecting never helped because the dead URL
  stayed in `videos.json`. Fix: errors from pre-signed URLs (upload
  session, download link) never mean signed out. 401/403/404 on the upload
  session is `NotFound` → `SessionLost` → a fresh session; on a download
  link it's a retry. A 401 on a bearer call first drops the cached access
  token and tries once more (`retry_rejected_token`); only a second 401 is
  a sign-out. Lesson: a status code means different things per URL; map
  errors where you know which URL was called.
- **"Still signs me out after the fix" was the old build again.** The run
  after 122a0e8 still logged `Upload -> Failed(SignedOut)` on the chunk
  PUT, which that fix makes impossible (the PUT uses no token), so the app
  opened was built before it. Nothing in `app.log` said which build ran or
  what OneDrive answered. Now startup logs `build: commit <sha>` (build.rs
  stamps `BUILD_COMMIT`; `+changes` = uncommitted edits), and a refused
  upload link, a refused fresh token and a dead refresh token are each
  logged with their status and message. First step for any "the fix didn't
  work": compare the log's `build:` line with the fix commit.
- **Rust tests run via `npm run test:rust`** (cargo is refused in the agent
  shell). `npm run test:all` runs both suites and is the `.project` test
  line.
