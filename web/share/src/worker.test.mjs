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

// OneDrive: a token endpoint and one share link that resolves (until `gone`).
function fakeOneDrive() {
  const state = { gone: false, tokenCalls: 0, itemCalls: 0, rejectNextToken: false };
  const fetch = async (url, init = {}) => {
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
  const call = (method, path, { key, body } = {}) =>
    app.fetch(
      new Request(`https://mw.test${path}`, {
        method,
        headers: key ? { Authorization: `Bearer ${key}` } : {},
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
  assert.equal(video.status, 302);
  assert.match(video.headers.get("Location"), /^https:\/\/od\.test\/dl/);
  assert.equal((await call("GET", `/page/${id}/download`)).status, 302);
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
