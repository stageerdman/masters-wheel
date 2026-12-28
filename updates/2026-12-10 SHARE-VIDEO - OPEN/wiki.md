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
- ~~**Video by 302, not by proxy**~~ — reversed 2026-12-28 (SHARE-SEEK):
  the browser kept reading from the OneDrive URL it was redirected to, and
  that URL dies within the hour, so jumps hung forever on a page left open.
  The Worker now streams `/page/:id/video` itself (`web/share/src/stream.js`).
  Download stays a 302. See `updates/2026-12-28 SHARE-SEEK - OPEN/wiki.md`.
- **Stop sharing removes the page first, then the OneDrive link**, and
  says "stopped" only when both are gone.
- **Share state in `<app data>/sharing/shares.json`**, not in `meta.json`,
  so the share state is never published itself.

## Spike findings (phase 0, 2026-12-10, real account, scripts in `spike/`)
- **`createLink` works with today's scope.** `POST /me/drive/items/{id}/createLink`
  `{type:"view",scope:"anonymous"}` on an app-folder item, with only
  `Files.ReadWrite.AppFolder`, returns a permission id and a
  `https://1drv.ms/v/c/<cid>/<token>` URL. No new scope, nobody reconnects.
- **Anonymous streaming: option D, OneDrive's own "Badger" token.** Every
  official route needs auth now: Graph `/shares` → 401 "Access token is
  empty", `api.onedrive.com/v1.0/shares` → 401 unauthenticated,
  `?download=1` → 301 to the photos.onedrive.com web viewer. What works
  with no Microsoft session (from this Mac *and* from the deployed Worker):
  `POST https://api-badgerp.svc.ms/v1.0/token {"appId":"5cbed6ac-…"}`
  (the token lives 7 days), then
  `GET https://my.microsoftpersonalcontent.com/_api/v2.0/shares/u!<base64url(link)>/driveitem`
  with `Authorization: Badger <token>` and `Prefer: autoredeem` →
  `@content.downloadUrl`. That URL answers Range with **206
  video/quicktime**, and sends `Content-Disposition: attachment` with the
  OneDrive item's name (the review title + extension), so Download gets a
  good file name for free. No CORS header, which a plain `<video src>`
  doesn't need. **Risk:** this is the endpoint OneDrive's web viewer uses,
  not a documented API. If Microsoft changes it, the page still loads
  (P5 "The video isn't available right now") and only the video stops.
  The fix would go in one file, `web/share/src/video.js`.
- **Deleting the permission kills the link at once.** Right after
  `DELETE /permissions/{id}`, the same driveitem call answers 404
  "Requested sharing link could not be found". A download URL that was
  already resolved can live on for its hour, so the Worker drops its cached URL
  on `DELETE /api/pages/:id` and checks that the page exists before every redirect.
- **Re-upload of the same path:** not tested live. The storage engine uploads
  with `conflictBehavior: replace` to the same path. The sharing engine
  compares the storage receipt's item id with the one it linked and makes
  a new link if they differ, so either answer is handled.
- **Domain:** `mw.erdman.xyz` is the Worker `masters-wheel-share` (custom
  domain, KV `masters-wheel-share-pages`, secret `PUBLISH_KEY`), deployed
  with the project's Cloudflare token. A test page created, read, streamed
  (302 → 206), downloaded and deleted on the live domain.
- **Publish key** lives in `<app data>/sharing/publish-key` (0600, made
  once by the setup step). `MW_SHARE_PUBLISH_KEY` overrides it. It isn't in
  `.env`, because the studio rewrites `.env` and the app mirrors that file over its
  own copy on every build, which would lose the key.
