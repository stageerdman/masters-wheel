// Run with `npm test`. The share Worker with a fake KV, fake assets and a
// fake OneDrive: ids, the publish key, 404s, headers and the video resolver.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./index.js";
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
  state.downloads.push(init.headers.get("range"));
  const n = Number(new URL(url).searchParams.get("n"));
  if (state.expired.has(n)) return new Response("<html></html>", { status: 401, headers: { "Content-Type": "text/html" } });
  if (state.downloadStatus) return new Response("", { status: state.downloadStatus });
  const common = { "Content-Type": "video/quicktime", "Accept-Ranges": "bytes", "Content-Disposition": 'attachment; filename="Call.mov"' };
  const range = /^bytes=(\d+)-(\d*)$/.exec(init.headers.get("range") ?? "");
  if (!range) return new Response(FILE, { status: 200, headers: { ...common, "Content-Length": String(FILE.length) } });
  const start = Number(range[1]);
  const end = Math.min(range[2] ? Number(range[2]) : FILE.length - 1, FILE.length - 1);
  if (start >= FILE.length) return new Response("", { status: 416, headers: { "Content-Range": `bytes */${FILE.length}` } });
  const body = init.method === "HEAD" ? null : FILE.slice(start, end + 1);
  return new Response(body, {
    status: 206,
    headers: { ...common, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${FILE.length}` },
  });
}

// OneDrive: a token endpoint, one share link that resolves (until `gone`) and
// the download host it resolves to.
function fakeOneDrive() {
  const state = { gone: false, tokenCalls: 0, itemCalls: 0, rejectNextToken: false, expired: new Set(), downloadStatus: 0, downloads: [] };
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
    return Response.json({ name: "Call.mov", size: 42, "@content.downloadUrl": `https://od.test/dl?n=${state.itemCalls}` });
  };
  return { state, fetch };
}

function setup({ now } = {}) {
  const kv = fakeKv();
  const onedrive = fakeOneDrive();
  const env = {
    PAGES: kv,
    PUBLISH_KEY: KEY,
    ASSETS: { fetch: async (req) => new Response(`asset ${new URL(req.url).pathname}`, { headers: { "Content-Type": "text/html" } }) },
  };
  const app = createApp({ fetch: onedrive.fetch, now });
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
  assert.deepEqual(onedrive.state.downloads, ["bytes=0-1", "bytes=5000-5999", "bytes=9990-"], "each range is asked of OneDrive as-is");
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
  onedrive.state.downloadStatus = 503;
  assert.equal((await call("GET", `/page/${id}/video`, { headers: { Range: "bytes=0-1" } })).status, 502);
  onedrive.state.downloadStatus = 0;
  onedrive.state.expired = new Set([1, 2]);
  assert.equal((await call("GET", `/page/${id}/video`, { headers: { Range: "bytes=0-1" } })).status, 502, "only one retry");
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
