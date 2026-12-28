// Serves a shared video as if it were faststart (index first), without
// touching the file in OneDrive. QuickTime and most recorders write the moov
// index at the END; a player can't show any frame until it has read all of
// it, and finding it costs a chain of small reads (5–15 s on a 2.4 h call,
// SHARE-SEEK wiki). Here the Worker reads the moov once, moves its chunk
// offsets, and serves the file as [head][moov][media data] — the same bytes
// `ffmpeg -c copy -movflags +faststart` would write — so the player gets the
// index in its first read. Media bytes still stream straight from OneDrive.
// Files already faststart, or laid out some other way, stream as they are:
// that choice depends only on the file, so every request agrees on it.

import { faststartPlan, locateMdat, mapRange, parseRange } from "./mp4.js";
import { ResolveFailed } from "./video.js";

const HEAD_BYTES = 64 * 1024;
// A 2.4 h call's moov is 13.9 MB; bigger than this, don't hold it in memory.
const MAX_MOOV = 32 * 1024 * 1024;
const PLANS_IN_MEMORY = 4;

export function createFaststart({ streamer, cache = null }) {
  // linkUrl -> Promise<plan | null>; null means "stream the file as it is".
  const plans = new Map();

  async function build(linkUrl) {
    const headRes = await streamer.range(linkUrl, 0, HEAD_BYTES - 1);
    const total = totalOf(headRes);
    const head = new Uint8Array(await headRes.arrayBuffer());
    const mdat = locateMdat(head);
    if (!mdat || mdat.end >= total || total - mdat.end > MAX_MOOV) return null;
    const tail = new Uint8Array(await (await streamer.range(linkUrl, mdat.end, total - 1)).arrayBuffer());
    const plan = faststartPlan(head, tail, total);
    return plan && { ...plan, contentType: headRes.headers.get("content-type") ?? "video/mp4" };
  }

  async function cachedOrBuilt(linkUrl) {
    const hit = await cache?.get(linkUrl);
    if (hit !== undefined) return hit;
    const plan = await build(linkUrl);
    await cache?.put(linkUrl, plan).catch((e) => console.error(`[faststart] cache put: ${e.message}`));
    return plan;
  }

  function planFor(linkUrl) {
    if (!plans.has(linkUrl)) {
      const pending = cachedOrBuilt(linkUrl);
      pending.catch(() => plans.delete(linkUrl));
      plans.set(linkUrl, pending);
      if (plans.size > PLANS_IN_MEMORY) plans.delete(plans.keys().next().value);
    }
    return plans.get(linkUrl);
  }

  // The file in OneDrive was replaced under the same link: the index no
  // longer matches it. Drop it; the player's retry gets a fresh one.
  async function forget(linkUrl) {
    plans.delete(linkUrl);
    await cache?.delete(linkUrl).catch((e) => console.error(`[faststart] cache delete: ${e.message}`));
  }

  // Media bytes start..end; checks the file is still the one the plan is for.
  async function readFile(linkUrl, plan, start, end) {
    const res = await streamer.range(linkUrl, start, end);
    const total = totalOf(res);
    if (res.status !== 206 || total !== plan.total) {
      await res.body?.cancel();
      if (total !== plan.total) await forget(linkUrl);
      throw new ResolveFailed(`media read ${start}-${end}: ${res.status}, file size ${total} (index is for ${plan.total})`);
    }
    return res;
  }

  return {
    // Never falls back to the original layout when building fails: other
    // requests of the same player may already have the index-first bytes,
    // and mixing the two layouts corrupts playback. One retry, then the
    // error goes up (a 502 the player can retry).
    async serve(request, linkUrl) {
      const plan = await planFor(linkUrl).catch((e) => {
        console.warn(`[faststart] building the index-first view failed, trying once more: ${e.message}`);
        return planFor(linkUrl);
      });
      if (!plan) return streamer.stream(request, linkUrl);
      return respond(request, plan, (start, end) => readFile(linkUrl, plan, start, end));
    },
  };
}

// The whole file's size, from a 206's "Content-Range: bytes a-b/total".
function totalOf(res) {
  return Number(res.headers.get("content-range")?.split("/")[1]);
}

async function respond(request, plan, readFile) {
  const { total } = plan;
  const range = request.headers.has("range") ? parseRange(request.headers.get("range"), total) : null;
  if (range === "unsatisfiable") {
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${total}`, "accept-ranges": "bytes" } });
  }
  const [start, end] = range ?? [0, total - 1];
  const length = end - start + 1;
  const headers = new Headers({ "content-type": plan.contentType, "content-length": String(length), "accept-ranges": "bytes" });
  if (range) headers.set("content-range", `bytes ${start}-${end}/${total}`);
  const status = range ? 206 : 200;
  if (request.method === "HEAD") return new Response(null, { status, headers });

  const { fromPrefix, fromFile } = mapRange(plan, start, end);
  const prefix = fromPrefix && plan.prefix.subarray(...fromPrefix);
  if (!fromFile) return new Response(prefix, { status, headers });
  // Started now, awaited only after the prefix is sent: an open-ended read
  // from the start must not wait a OneDrive round trip for bytes in memory.
  const filePart = readFile(...fromFile);
  if (!prefix) return new Response((await filePart).body, { status, headers });
  return new Response(prepend(prefix, filePart, length), { status, headers });
}

// The prefix bytes, then the file's stream. FixedLengthStream (Workers only)
// keeps Content-Length on the response, which WebKit relies on for ranges.
function prepend(bytes, filePart, length) {
  const { readable, writable } = typeof FixedLengthStream === "function" ? new FixedLengthStream(length) : new TransformStream();
  pump(writable, bytes, filePart);
  return readable;
}

async function pump(writable, bytes, filePart) {
  const writer = writable.getWriter();
  try {
    await writer.write(bytes);
    const res = await filePart;
    writer.releaseLock();
    await res.body.pipeTo(writable);
  } catch (e) {
    // Usually the player cancelled (it moved on); otherwise the media read
    // failed and the player sees a cut-short response and retries.
    console.warn(`[faststart] stream ended early: ${e?.message ?? e}`);
    await writer.abort(e).catch(() => {});
    await filePart.then((res) => res.body?.cancel()).catch(() => {});
  }
}

// Cloudflare's per-colo cache, so a fresh Worker instance doesn't re-read
// the moov from OneDrive. Keys are hashed: the share link is a credential.
export function edgeCache(cache) {
  async function requestFor(key) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
    const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    return new Request(`https://mw.erdman.xyz/__faststart/${hex}`);
  }
  return {
    // plan, null (stream as is), or undefined (not cached).
    async get(key) {
      const hit = await cache.match(await requestFor(key));
      if (!hit) return undefined;
      if (hit.headers.get("x-plan") === "none") return null;
      return {
        total: Number(hit.headers.get("x-total")),
        mdatStart: Number(hit.headers.get("x-mdat-start")),
        contentType: hit.headers.get("content-type"),
        prefix: new Uint8Array(await hit.arrayBuffer()),
      };
    },
    async put(key, plan) {
      const headers = { "cache-control": "max-age=604800" };
      const response = plan
        ? new Response(plan.prefix, {
            headers: { ...headers, "content-type": plan.contentType, "x-total": String(plan.total), "x-mdat-start": String(plan.mdatStart) },
          })
        : new Response(null, { headers: { ...headers, "x-plan": "none" } });
      await cache.put(await requestFor(key), response);
    },
    async delete(key) {
      await cache.delete(await requestFor(key));
    },
  };
}
