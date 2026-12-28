// Streams the shared video through the Worker, one Range request at a time.
// Why not a 302 to OneDrive: the browser keeps reading from the URL it was
// redirected to, and that URL dies within the hour. After that every read
// gets 401 and the player hangs on "loading" with no error event (WebKit
// retried a dead URL tens of thousands of times in the SHARE-SEEK spike).
// Here the browser only ever sees /page/:id/video, and the Worker swaps in a
// fresh download URL whenever OneDrive refuses an old one. Bodies are piped
// through, never buffered, so a seek costs only the bytes it asks for.

import { ResolveFailed } from "./video.js";

const REQUEST_HEADERS = ["range", "if-range"];
const RESPONSE_HEADERS = ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"];
const EXPIRED = new Set([401, 403]);

function pick(headers, names) {
  const picked = new Headers();
  for (const name of names) {
    const value = headers.get(name);
    if (value !== null) picked.set(name, value);
  }
  return picked;
}

export function createStreamer({ fetch, resolver }) {
  async function fromOneDrive(request, linkUrl) {
    const { downloadUrl } = await resolver.resolve(linkUrl);
    return fetch(downloadUrl, { method: request.method, headers: pick(request.headers, REQUEST_HEADERS) });
  }

  return {
    // The OneDrive answer (200, 206 or 416) with only the headers a player needs.
    async stream(request, linkUrl) {
      let res = await fromOneDrive(request, linkUrl);
      if (EXPIRED.has(res.status)) {
        await res.body?.cancel();
        resolver.forget(linkUrl);
        res = await fromOneDrive(request, linkUrl);
      }
      if (!res.ok && res.status !== 416) {
        await res.body?.cancel();
        throw new ResolveFailed(`download: ${res.status} for range ${request.headers.get("range") ?? "none"}`);
      }
      return new Response(res.body, { status: res.status, headers: pick(res.headers, RESPONSE_HEADERS) });
    },
  };
}
