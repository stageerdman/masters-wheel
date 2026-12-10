// Every public response goes through here, so the security headers can't
// be forgotten on one route. no-referrer keeps the page id out of Referer
// headers; noindex keeps shared pages out of search engines.

const CSP = [
  "default-src 'none'",
  // Next.js's static export boots with small inline scripts.
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  // The video is a 302 to OneDrive's own download host.
  "media-src 'self' https:",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

export const SECURITY_HEADERS = {
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": CSP,
};

export function secure(response) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function json(value, status = 200, extra = {}) {
  return secure(
    new Response(JSON.stringify(value), {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
    }),
  );
}

export function empty(status) {
  return secure(new Response(null, { status, headers: { "Cache-Control": "no-store" } }));
}

export function redirect(location) {
  return secure(new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } }));
}

// Unknown and stopped pages look exactly the same, so ids can't be probed.
// The words match the share page's own P6 state (docs/share-page/SPEC.md).
const NOT_FOUND_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Shared review</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
font-family:system-ui,sans-serif;background:#fff;color:#111;text-align:center;padding:1rem}
p{margin:.25rem 0}.muted{color:#666}</style></head>
<body><main><p>This review isn't shared.</p><p class="muted">Ask the person who sent it for a new link.</p></main></body></html>`;

export function notFoundPage() {
  return secure(
    new Response(NOT_FOUND_HTML, {
      status: 404,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    }),
  );
}
