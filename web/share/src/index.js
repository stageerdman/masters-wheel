// mw.erdman.xyz: public read-only Performance Review pages.
//   GET    /page/:id            the share page (static share.html), or 404
//   GET    /page/:id/video      the video, streamed from OneDrive with Range, index first (faststart.js)
//   GET    /page/:id/download   302 to the same file (OneDrive sends it as a download)
//   GET    /api/pages/:id       the page's snapshot JSON
//   POST   /api/pages           publish key: create, returns { id }
//   PUT    /api/pages/:id       publish key: replace
//   DELETE /api/pages/:id       publish key: stop sharing
// Everything else is a static asset (the share page's JS and CSS).

import { BadRequest, isAuthorized, newPageId, pageStore, readPageBody } from "./pages.js";
import { empty, json, notFoundPage, redirect, secure } from "./respond.js";
import { createFaststart, edgeCache } from "./faststart.js";
import { createStreamer } from "./stream.js";
import { LinkGone, createResolver } from "./video.js";

const PAGE = /^\/page\/([^/]+)(?:\/(video|download))?\/?$/;
const API = /^\/api\/pages(?:\/([^/]+))?\/?$/;

// Workers refuse a detached global fetch ("Illegal invocation"), so wrap it.
// `cache` is Cloudflare's edge cache in production; tests run without one.
export function createApp({ fetch: fetchFn = (...args) => fetch(...args), now, cache = null } = {}) {
  const resolver = createResolver({ fetch: fetchFn, now });
  const streamer = createStreamer({ fetch: fetchFn, resolver });
  const faststart = createFaststart({ streamer, cache: cache && edgeCache(cache) });

  async function page(request, env, id, part) {
    const stored = await pageStore(env.PAGES).get(id);
    if (!stored) return notFoundPage();
    if (!part) {
      const html = await env.ASSETS.fetch(new Request(new URL("/share", request.url)));
      const response = secure(html);
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
    try {
      if (part === "video") return secure(await faststart.serve(request, stored.linkUrl));
      // A download reads the file once from the start, well inside the URL's hour.
      const video = await resolver.resolve(stored.linkUrl);
      return redirect(video.downloadUrl);
    } catch (error) {
      if (error instanceof LinkGone) return notFoundPage();
      console.error(`[video] page ${id}: ${error.message}`);
      return json({ error: "The video isn't available right now." }, 502);
    }
  }

  async function api(request, env, id) {
    const store = pageStore(env.PAGES);
    if (request.method === "GET" && id) {
      const stored = await store.get(id);
      if (!stored) return json({ error: "not shared" }, 404);
      return json(stored.snapshot, 200, { "Cache-Control": "max-age=15" });
    }
    if (!["POST", "PUT", "DELETE"].includes(request.method)) return empty(405);
    if (!isAuthorized(request, env.PUBLISH_KEY)) return json({ error: "unauthorized" }, 401);
    if (request.method === "DELETE" && id) {
      const stored = await store.get(id);
      if (stored) resolver.forget(stored.linkUrl);
      await store.delete(id);
      return empty(204);
    }
    try {
      if (request.method === "POST" && !id) {
        const newId = newPageId();
        await store.put(newId, await readPageBody(request));
        return json({ id: newId }, 201);
      }
      if (request.method === "PUT" && id) {
        const stored = await store.get(id);
        if (!stored) return json({ error: "not shared" }, 404);
        const next = await readPageBody(request);
        if (next.linkUrl !== stored.linkUrl) resolver.forget(stored.linkUrl);
        await store.put(id, next);
        return empty(204);
      }
    } catch (error) {
      if (error instanceof BadRequest) return json({ error: error.message }, 400);
      throw error;
    }
    return empty(405);
  }

  return {
    async fetch(request, env) {
      const { pathname } = new URL(request.url);
      const pageMatch = PAGE.exec(pathname);
      if (pageMatch) {
        if (request.method !== "GET" && request.method !== "HEAD") return empty(405);
        return page(request, env, pageMatch[1], pageMatch[2]);
      }
      const apiMatch = API.exec(pathname);
      if (apiMatch) return api(request, env, apiMatch[1]);
      if (pathname.startsWith("/_next/")) return env.ASSETS.fetch(request);
      return notFoundPage();
    },
  };
}

export default createApp({ cache: globalThis.caches?.default ?? null });
