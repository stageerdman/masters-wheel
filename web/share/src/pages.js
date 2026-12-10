// Page storage in KV and the publish-key check. One KV key per page:
// "page:<id>" -> { snapshot, linkUrl }. Only the snapshot is ever served;
// the OneDrive link stays inside the Worker.

const PREFIX = "page:";
const ID_BYTES = 16;
const ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;
// A long transcript is well under this; anything bigger is a mistake.
const MAX_BODY_BYTES = 5_000_000;

// 128 random bits, base64url: never derived from the record, title or time.
export function newPageId(random = crypto.getRandomValues.bind(crypto)) {
  const bytes = random(new Uint8Array(ID_BYTES));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function isPageId(id) {
  return ID_PATTERN.test(id);
}

// Constant-time compare, so the key can't be guessed byte by byte.
export function isAuthorized(request, publishKey) {
  if (!publishKey) return false;
  const given = request.headers.get("Authorization") ?? "";
  const expected = `Bearer ${publishKey}`;
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= (a[i] ?? 0) ^ b[i];
  return diff === 0;
}

export class BadRequest extends Error {}

// { snapshot: object, linkUrl: "https://..." } or BadRequest.
export async function readPageBody(request) {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new BadRequest("body too large");
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new BadRequest("body is not JSON");
  }
  if (!body || typeof body.snapshot !== "object" || body.snapshot === null) throw new BadRequest("no snapshot");
  if (typeof body.linkUrl !== "string" || !body.linkUrl.startsWith("https://")) throw new BadRequest("no linkUrl");
  return { snapshot: body.snapshot, linkUrl: body.linkUrl };
}

export function pageStore(kv) {
  return {
    async get(id) {
      if (!isPageId(id)) return null;
      return kv.get(PREFIX + id, "json");
    },
    async put(id, page) {
      await kv.put(PREFIX + id, JSON.stringify(page));
    },
    async delete(id) {
      if (isPageId(id)) await kv.delete(PREFIX + id);
    },
  };
}
