# SHARE-VIDEO — wiki

Durable decisions and lessons. The roadmap and live status live in
`update v1.md`.

## Decisions (from the roadmap, 2026-12-10)
- **The app owns secrets; the Worker owns only public data.** Microsoft
  tokens never leave the Mac. The Worker keeps page snapshots and the
  anonymous OneDrive link URL, nothing else.
- **Snapshot = the record's raw files**, parsed on the page by the same
  TS parsers the app uses (`recordFromFiles`), so the page can't drift
  from the app.
- **Page ids: 128 random bits, base64url, made by the Worker.** Unknown
  and revoked ids give the same 404.
- **Video by 302, not by proxy**, the same choice as `media_server.rs`:
  no video bytes pass through Cloudflare and Range requests work.
- **Stop sharing removes the page first, then the OneDrive link**, and
  says "stopped" only when both are gone.
- **Share state in `<app data>/sharing/shares.json`**, not in `meta.json`,
  so the share state is never published itself.

## Spike findings
(phase 0, not run yet)
