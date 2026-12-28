// Run with `npm test`. The share Worker with a fake KV, fake assets and a
// fake OneDrive: ids, the publish key, 404s, headers and the video resolver.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./index.js";
import { boxes } from "./mp4.js";
import { box, chunkTable, quicktime } from "./mp4.testkit.mjs";
import { isAuthorized, newPageId } from "./pages.js";
import { SECURITY_HEADERS } from "./respond.js";
import { createResolver, shareIdOf } from "./video.js";

const KEY = "k".repeat(48);
const LINK = "https://1drv.ms/v/c/abc/IQA";
const SNAPSHOT = { version: 1, publishedAt: "2026-12-10T10:00:00Z", files: { meta: "{}" } };

function fakeKv() {
  const map = new Map();
  return {
    map,
    async get(key, type) {
      const value = map.get(key);
      return value === undefined ? null : type === "json" ? JSON.parse(value) : value;
    },
    async put(key, value) {
      map.set(key, value);
    },
    async delete(key) {
      map.delete(key);
    },
  };
}

// The file behind the share link: byte i is i % 251, so any slice is checkable.
const FILE = Uint8Array.from({ length: 10_000 }, (_, i) => i % 251);

// OneDrive's download host: honours Range like the real one (206 + Content-Range,
// 416 past the end) and answers 401 for download URLs listed in `expired`.
function serveDownload(state, url, init) {
  const { file } = state;
  state.downloads.push(init.headers.get("range"));
  const n = Number(new URL(url).searchParams.get("n"));
  if (state.expired.has(n)) return new Response("<html></html>", { status: 401, headers: { "Content-Type": "text/html" } });
  if (state.downloadStatus) return new Response("", { status: state.downloadStatus });
  if (state.failNext > 0 && state.failNext--) return new Response("", { status: 503 });
  const common = { "Content-Type": "video/quicktime", "Accept-Ranges": "bytes", "Content-Disposition": 'attachment; filename="Call.mov"' };
  const range = /^bytes=(\d+)-(\d*)$/.exec(init.headers.get("range") ?? "");
  if (!range) return new Response(file, { status: 200, headers: { ...common, "Content-Length": String(file.length) } });
  const start = Number(range[1]);
  const end = Math.min(range[2] ? Number(range[2]) : file.length - 1, file.length - 1);
  if (start >= file.length) return new Response("", { status: 416, headers: { "Content-Range": `bytes */${file.length}` } });
  const body = init.method === "HEAD" ? null : file.slice(start, end + 1);
  return new Response(body, {
    status: 206,
    headers: { ...common, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${file.length}` },
  });
}

// OneDrive: a token endpoint, one share link that resolves (until `gone`) and
// the download host it resolves to, serving `file`.
function fakeOneDrive(file = FILE) {
  const state = { file, gone: false, tokenCalls: 0, itemCalls: 0, rejectNextToken: false, expired: new Set(), downloadStatus: 0, downloads: [] };
  const fetch = async (url, init = {}) => {
    if (url.startsWith("https://od.test/dl")) return serveDownload(state, url, init);
    if (url.startsWith("https://api-badgerp.svc.ms")) {
      state.tokenCalls++;
      return Response.json({ token: `t${state.tokenCalls}`, expiryTimeUtc: new Date(Date.now() + 7 * 864e5).toISOString() });
    }
    state.itemCalls++;
    if (state.rejectNextToken) {
      state.rejectNextToken = false;
      return new Response("", { status: 401 });
    }
    if (state.gone) return new Response("{}", { status: 404 });
    assert.ok(url.includes(shareIdOf(LINK)));
    assert.match(init.headers.Authorization, /^Badger t\d+$/);
    return Response.json({ name: "Call.mov", size: state.file.length, "@content.downloadUrl": `https://od.test/dl?n=${state.itemCalls}` });
  };
  return { state, fetch };
}

function setup({ now, file, cache = null, kv = fakeKv() } = {}) {
  const onedrive = fakeOneDrive(file);
  const env = {
    PAGES: kv,
    PUBLISH_KEY: KEY,
    ASSETS: { fetch: async (req) => new Response(`asset ${new URL(req.url).pathname}`, { headers: { "Content-Type": "text/html" } }) },
  };
  const app = createApp({ fetch: onedrive.fetch, now, cache });
  const call = (method, path, { key, body, headers = {} } = {}) =>
    app.fetch(
      new Request(`https://mw.test${path}`, {
        method,
        headers: key ? { Authorization: `Bearer ${key}`, ...headers } : headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      env,
    );
  return { kv, onedrive, call };
}

async function publish(call) {
  const res = await call("POST", "/api/pages", { key: KEY, body: { snapshot: SNAPSHOT, linkUrl: LINK } });
  assert.equal(res.status, 201);
  return (await res.json()).id;
}

test("page ids are 22 base64url characters and don't repeat", () => {
  const seen = new Set();
  for (let i = 0; i < 5000; i++) {
    const id = newPageId();
    assert.match(id, /^[A-Za-z0-9_-]{22}$/);
    seen.add(id);
  }
  assert.equal(seen.size, 5000);
});

test("writes need the exact publish key", async () => {
  const { call } = setup();
  for (const key of [undefined, "wrong", KEY + "x", KEY.slice(1)]) {
    const res = await call("POST", "/api/pages", { key, body: { snapshot: SNAPSHOT, linkUrl: LINK } });
    assert.equal(res.status, 401, `key ${key}`);
  }
  assert.equal((await call("DELETE", "/api/pages/AAAAAAAAAAAAAAAAAAAAAA")).status, 401);
  assert.equal(isAuthorized(new Request("https://x", { headers: { Authorization: "Bearer " } }), ""), false);
});

test("a published page serves its snapshot, the page and the video; the link stays private", async () => {
  const { call } = setup();
  const id = await publish(call);
  const api = await call("GET", `/api/pages/${id}`);
  assert.equal(api.status, 200);
  assert.deepEqual(await api.json(), SNAPSHOT);
  const page = await call("GET", `/page/${id}`);
  assert.equal(page.status, 200);
  assert.equal(await page.text(), "asset /share");
  const video = await call("GET", `/page/${id}/video`);
  assert.equal(video.status, 200);
  assert.deepEqual(new Uint8Array(await video.arrayBuffer()), FILE);
  assert.equal(video.headers.get("Location"), null, "the OneDrive URL never reaches the browser");
  const download = await call("GET", `/page/${id}/download`);
  assert.equal(download.status, 302);
  assert.match(download.headers.get("Location"), /^https:\/\/od\.test\/dl/);
});

// Regression: SHARE-SEEK (2026-12-28). A jump must fetch only the bytes it needs.
test("a Range request on the video gets 206 with exactly those bytes", async () => {
  const { call, onedrive } = setup();
  const id = await publish(call);
  for (const [range, start, end] of [["bytes=0-1", 0, 1], ["bytes=5000-5999", 5000, 5999], ["bytes=9990-", 9990, 9999]]) {
    const res = await call("GET", `/page/${id}/video`, { headers: { Range: range } });
    assert.equal(res.status, 206, range);
    assert.equal(res.headers.get("Content-Range"), `bytes ${start}-${end}/${FILE.length}`);
    assert.equal(res.headers.get("Content-Length"), String(end - start + 1));
    assert.equal(res.headers.get("Accept-Ranges"), "bytes");
    assert.equal(res.headers.get("Content-Type"), "video/quicktime");
    assert.equal(res.headers.get("Content-Disposition"), null, "the player gets a stream, not an attachment");
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), FILE.slice(start, end + 1));
  }
  const [probe, ...asked] = onedrive.state.downloads;
  assert.equal(probe, "bytes=0-65535","one look at the head: not an MP4, so no index-first view");
  assert.deepEqual(asked, ["bytes=0-1", "bytes=5000-5999", "bytes=9990-"], "each range is asked of OneDrive as-is");
  assert.equal(onedrive.state.itemCalls, 1, "the download URL is resolved once and reused");
  const past = await call("GET", `/page/${id}/video`, { headers: { Range: "bytes=20000-" } });
  assert.equal(past.status, 416);
  assert.equal(past.headers.get("Content-Range"), `bytes */${FILE.length}`);
  const head = await call("HEAD", `/page/${id}/video`, { headers: { Range: "bytes=100-199" } });
  assert.equal(head.status, 206);
  assert.equal(head.headers.get("Content-Length"), "100");
});

// Regression: SHARE-SEEK. The hang: the browser held a OneDrive URL past its
// hour, every read got 401 and the player spun forever.
test("an expired download URL is replaced, and the seek still gets its bytes", async () => {
  const { call, onedrive } = setup();
  const id = await publish(call);
  await call("GET", `/page/${id}/video`, { headers: { Range: "bytes=0-1" } });
  onedrive.state.expired.add(1);
  const res = await call("GET", `/page/${id}/video`, { headers: { Range: "bytes=8000-8009" } });
  assert.equal(res.status, 206);
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), FILE.slice(8000, 8010));
  assert.equal(onedrive.state.itemCalls, 2, "a fresh URL was resolved");
  await call("GET", `/page/${id}/video`, { headers: { Range: "bytes=0-1" } });
  assert.equal(onedrive.state.itemCalls, 2, "and kept for the next seeks");
});

test("OneDrive failing gives a 502, not a broken stream", async () => {
  const { call, onedrive } = setup();
  const id = await publish(call);
  await call("GET", `/page/${id}/video`, { headers: { Range: "bytes=0-1" } });
  onedrive.state.downloadStatus = 503;
  assert.equal((await call("GET", `/page/${id}/video`, { headers: { Range: "bytes=0-1" } })).status, 502);
  onedrive.state.downloadStatus = 0;
  onedrive.state.expired = new Set([1, 2]);
  assert.equal((await call("GET", `/page/${id}/video`, { headers: { Range: "bytes=0-1" } })).status, 502, "only one retry");
});

// SHARE-SEEK round 2: recordings keep their moov index at the end, so the
// first jump waited 7–15 s for the player to find and read it. The Worker
// serves them index first instead.
test("an index-at-the-end video is served index first; every chunk offset still points at the same media bytes", async () => {
  const { file, mdatStart, mdatEnd } = quicktime();
  const { call } = setup({ file });
  const id = await publish(call);
  const res = await call("GET", `/page/${id}/video`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Content-Length"), String(file.length));
  const served = new Uint8Array(await res.arrayBuffer());
  assert.deepEqual(boxes(served).map((b) => b.type), ["ftyp", "wide", "moov", "mdat"]);
  const moovSize = file.length - mdatEnd;
  const moov = served.subarray(mdatStart, mdatStart + moovSize);
  const [oldTables, newTables] = [file.subarray(mdatEnd), moov].map((m) => [...chunkTable(m, "stco"), ...chunkTable(m, "co64")]);
  newTables.forEach((at, i) => assert.deepEqual(served.subarray(at, at + 8), file.subarray(oldTables[i], oldTables[i] + 8)));
  assert.deepEqual(served.subarray(mdatStart + moovSize), file.subarray(mdatStart, mdatEnd), "media data follows unchanged");
});

test("ranges of the index-first view return its exact bytes; OneDrive is only asked for media after the one index read", async () => {
  const { file, mdatEnd } = quicktime();
  const { call, onedrive } = setup({ file });
  const id = await publish(call);
  const whole = new Uint8Array(await (await call("GET", `/page/${id}/video`)).arrayBuffer());
  const split = file.length - mdatEnd + 28;
  onedrive.state.downloads = [];
  for (const [range, start, end] of [["bytes=0-1", 0, 1], [`bytes=10-${split + 9}`, 10, split + 9], [`bytes=${split + 5}-${split + 99}`, split + 5, split + 99], ["bytes=-50", file.length - 50, file.length - 1]]) {
    const res = await call("GET", `/page/${id}/video`, { headers: { Range: range } });
    assert.equal(res.status, 206, range);
    assert.equal(res.headers.get("Content-Range"), `bytes ${start}-${end}/${file.length}`, range);
    assert.equal(res.headers.get("Content-Length"), String(end - start + 1), range);
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), whole.slice(start, end + 1), range);
  }
  assert.deepEqual(onedrive.state.downloads, ["bytes=28-37", "bytes=33-127", `bytes=${mdatEnd - 50}-${mdatEnd - 1}`], "the head of the view comes from memory");
  assert.equal((await call("GET", `/page/${id}/video`, { headers: { Range: `bytes=${file.length}-` } })).status, 416);
  const head = await call("HEAD", `/page/${id}/video`, { headers: { Range: "bytes=0-99" } });
  assert.equal(head.status, 206);
  assert.equal(head.headers.get("Content-Length"), "100");
});

test("a fresh Worker instance takes the index from the edge cache instead of OneDrive", async () => {
  const { file } = quicktime();
  const stored = new Map();
  const cache = {
    match: async (req) => stored.get(req.url)?.clone(),
    put: async (req, res) => void stored.set(req.url, res),
    delete: async (req) => stored.delete(req.url),
  };
  const first = setup({ file, cache });
  const id = await publish(first.call);
  const viaFirst = new Uint8Array(await (await first.call("GET", `/page/${id}/video`, { headers: { Range: "bytes=0-199" } })).arrayBuffer());
  assert.equal(first.onedrive.state.downloads.length, 2, "head + moov, once");
  assert.ok([...stored.keys()].every((url) => !url.includes(LINK) && !url.includes("1drv")), "the share link isn't in the cache key");
  const second = setup({ file, cache, kv: first.kv });
  const viaSecond = new Uint8Array(await (await second.call("GET", `/page/${id}/video`, { headers: { Range: "bytes=0-199" } })).arrayBuffer());
  assert.deepEqual(viaSecond, viaFirst);
  assert.deepEqual(second.onedrive.state.downloads, [], "served from the cached index");
  assert.equal(second.onedrive.state.itemCalls, 0, "without even looking the link up");
});

test("a file replaced under the same link drops the old index instead of serving it with the new media", async () => {
  const { file, mdatStart } = quicktime();
  const { call, onedrive } = setup({ file });
  const id = await publish(call);
  await call("GET", `/page/${id}/video`, { headers: { Range: "bytes=0-99" } });
  const replaced = quicktime({ stco: [36, 40] }).file;
  onedrive.state.file = replaced;
  const res = await call("GET", `/page/${id}/video`, { headers: { Range: "bytes=-10" } });
  assert.equal(res.status, 502, "the media read sees a different file size");
  const again = await call("GET", `/page/${id}/video`);
  const served = new Uint8Array(await again.arrayBuffer());
  assert.equal(served.length, replaced.length);
  assert.equal(new TextDecoder().decode(served.subarray(mdatStart + 4, mdatStart + 8)), "moov", "rebuilt for the new file");
});

// Regression: right after the round-2 deploy one request got the original
// layout while the next got the index-first one; a player mixing the two
// reads garbage. A failed index read is retried, then a 502, never a switch.
test("a failed index read is retried and never answered with the original layout", async () => {
  const { file, mdatStart } = quicktime();
  const { call, onedrive } = setup({ file });
  const id = await publish(call);
  const typeAt = async (res) => new TextDecoder().decode((await res.arrayBuffer()).slice(4, 8));
  const range = { headers: { Range: `bytes=${mdatStart}-${mdatStart + 7}` } };
  onedrive.state.failNext = 2;
  assert.equal((await call("GET", `/page/${id}/video`, range)).status, 502);
  onedrive.state.failNext = 1;
  const res = await call("GET", `/page/${id}/video`, range);
  assert.equal(res.status, 206);
  assert.equal(await typeAt(res), "moov");
});

test("an index-first file streams as it is", async () => {
  const file = new Uint8Array([...box("ftyp", 12), ...box("moov", 40), ...box("mdat", 100)]);
  const { call, onedrive } = setup({ file });
  const id = await publish(call);
  const res = await call("GET", `/page/${id}/video`, { headers: { Range: "bytes=20-29" } });
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), file.slice(20, 30));
  assert.equal(onedrive.state.downloads.at(-1), "bytes=20-29");
});

test("unknown, malformed and stopped ids all get the same 404", async () => {
  const { call } = setup();
  const id = await publish(call);
  assert.equal((await call("DELETE", `/api/pages/${id}`, { key: KEY })).status, 204);
  const bodies = [];
  for (const path of [`/page/${id}`, "/page/AAAAAAAAAAAAAAAAAAAAAA", "/page/../etc", `/page/${id}/video`]) {
    const res = await call("GET", path);
    assert.equal(res.status, 404, path);
    bodies.push(await res.text());
  }
  assert.equal(new Set(bodies).size, 1);
  assert.equal((await call("GET", `/api/pages/${id}`)).status, 404);
});

test("PUT replaces the snapshot; PUT on a stopped page is 404", async () => {
  const { call } = setup();
  const id = await publish(call);
  const next = { ...SNAPSHOT, publishedAt: "2026-12-10T11:00:00Z" };
  assert.equal((await call("PUT", `/api/pages/${id}`, { key: KEY, body: { snapshot: next, linkUrl: LINK } })).status, 204);
  assert.deepEqual(await (await call("GET", `/api/pages/${id}`)).json(), next);
  await call("DELETE", `/api/pages/${id}`, { key: KEY });
  assert.equal((await call("PUT", `/api/pages/${id}`, { key: KEY, body: { snapshot: next, linkUrl: LINK } })).status, 404);
});

test("bad bodies are refused", async () => {
  const { call } = setup();
  for (const body of [{}, { snapshot: SNAPSHOT }, { snapshot: SNAPSHOT, linkUrl: "http://plain" }, { snapshot: null, linkUrl: LINK }]) {
    assert.equal((await call("POST", "/api/pages", { key: KEY, body })).status, 400);
  }
});

test("every public response carries the security headers", async () => {
  const { call } = setup();
  const id = await publish(call);
  for (const path of [`/page/${id}`, `/api/pages/${id}`, `/page/${id}/video`, "/page/nope", "/"]) {
    const res = await call("GET", path);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) assert.equal(res.headers.get(name), value, `${path} ${name}`);
  }
});

test("a deleted OneDrive link makes the video 404", async () => {
  const { call, onedrive } = setup();
  const id = await publish(call);
  onedrive.state.gone = true;
  assert.equal((await call("GET", `/page/${id}/video`)).status, 404);
});

test("the resolver caches a URL for 30 minutes, then resolves again", async () => {
  let clock = 1_000_000;
  const onedrive = fakeOneDrive();
  const resolver = createResolver({ fetch: onedrive.fetch, now: () => clock });
  const first = await resolver.resolve(LINK);
  assert.equal((await resolver.resolve(LINK)).downloadUrl, first.downloadUrl);
  assert.equal(onedrive.state.itemCalls, 1);
  clock += 31 * 60 * 1000;
  assert.notEqual((await resolver.resolve(LINK)).downloadUrl, first.downloadUrl);
  assert.equal(onedrive.state.itemCalls, 2);
  assert.equal(onedrive.state.tokenCalls, 1, "the token is reused");
});

test("a refused token is replaced once; forget drops the cached URL", async () => {
  const onedrive = fakeOneDrive();
  const resolver = createResolver({ fetch: onedrive.fetch });
  await resolver.resolve(LINK);
  resolver.forget(LINK);
  onedrive.state.rejectNextToken = true;
  await resolver.resolve(LINK);
  assert.equal(onedrive.state.tokenCalls, 2);
});
