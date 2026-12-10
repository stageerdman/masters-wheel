// Turns an anonymous OneDrive view link into a short-lived, pre-signed
// download URL the viewer's browser can stream with Range requests. No
// Microsoft account is involved: OneDrive's own web viewer gets an
// anonymous "Badger" token and redeems the share link with it (phase 0
// spike, updates/2026-12-10 SHARE-VIDEO - OPEN/wiki.md). The browser is
// sent there by 302, so no video bytes pass through Cloudflare.

const TOKEN_URL = "https://api-badgerp.svc.ms/v1.0/token";
// OneDrive web's public app id for anonymous share access.
const BADGER_APP_ID = "5cbed6ac-a083-4e14-b191-b4ba07653de2";
const DRIVE_ITEM_URL = "https://my.microsoftpersonalcontent.com/_api/v2.0/shares";
// Download URLs live about an hour; hand each out for half of that.
const URL_TTL_MS = 30 * 60 * 1000;
// Badger tokens live a week; get a new one well before that.
const TOKEN_MARGIN_MS = 60 * 60 * 1000;

export class LinkGone extends Error {}
export class ResolveFailed extends Error {}

export function shareIdOf(linkUrl) {
  const bytes = new TextEncoder().encode(linkUrl);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return "u!" + btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// One resolver per Worker isolate: it keeps the token and the URLs it
// handed out in memory. `fetch` and `now` are passed in for the tests.
export function createResolver({ fetch, now = () => Date.now() }) {
  let token = null;
  const urls = new Map();

  async function badgerToken(forceNew) {
    if (!forceNew && token && token.expiresAt - TOKEN_MARGIN_MS > now()) return token.value;
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appId: BADGER_APP_ID }),
    });
    if (!res.ok) throw new ResolveFailed(`badger token: ${res.status}`);
    const body = await res.json();
    const expiresAt = Date.parse(body.expiryTimeUtc);
    token = { value: body.token, expiresAt: Number.isNaN(expiresAt) ? now() + TOKEN_MARGIN_MS * 2 : expiresAt };
    return token.value;
  }

  async function driveItem(linkUrl, forceNewToken) {
    const url = `${DRIVE_ITEM_URL}/${shareIdOf(linkUrl)}/driveitem?$select=id,name,size,@content.downloadUrl`;
    const auth = await badgerToken(forceNewToken);
    return fetch(url, { headers: { Authorization: `Badger ${auth}`, Prefer: "autoredeem" } });
  }

  async function lookUp(linkUrl) {
    let res = await driveItem(linkUrl, false);
    if (res.status === 401) res = await driveItem(linkUrl, true);
    if (res.status === 404 || res.status === 403) throw new LinkGone(`share link: ${res.status}`);
    if (!res.ok) throw new ResolveFailed(`share link: ${res.status}`);
    const item = await res.json();
    const downloadUrl = item["@content.downloadUrl"];
    if (typeof downloadUrl !== "string") throw new ResolveFailed("share link: no download URL");
    return { downloadUrl, name: item.name ?? "", size: item.size ?? 0 };
  }

  return {
    // { downloadUrl, name, size }, cached per link for half its lifetime.
    async resolve(linkUrl) {
      const cached = urls.get(linkUrl);
      if (cached && cached.until > now()) return cached.video;
      const video = await lookUp(linkUrl);
      urls.set(linkUrl, { video, until: now() + URL_TTL_MS });
      return video;
    },
    // A stopped page must not keep streaming from the cache.
    forget(linkUrl) {
      urls.delete(linkUrl);
    },
  };
}
