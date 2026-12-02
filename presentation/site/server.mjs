// Static server for the presentation site. Serves presentation/site/ and
// the loop video at /loop.mov and the core-feature visuals at /features/, with byte ranges (Safari needs them to play video).
// Run: npm run site  (reads PORT, default 3599)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const routes = {
  "/loop.mov": path.join(here, "../loop-video/masters-wheel-loop.mov"),
  "/assets/masters-wheel-logo.png": path.join(here, "../../public/masters-wheel-logo.png"),
};
const types = { ".html": "text/html; charset=utf-8", ".png": "image/png", ".woff2": "font/woff2", ".mov": "video/quicktime" };

// The core-feature visuals live with their render rig in presentation/core-features/.
const featureDir = path.join(here, "../core-features");

function resolve(urlPath) {
  if (routes[urlPath]) return routes[urlPath];
  const feature = /^\/features\/(core_0\d_[a-z-]+_2x\.png)$/.exec(urlPath);
  if (feature) return path.join(featureDir, feature[1]);
  const file = path.normalize(path.join(here, urlPath === "/" ? "index.html" : urlPath));
  return file.startsWith(here + path.sep) ? file : null;
}

const server = http.createServer((req, res) => {
  const file = resolve(decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { "content-type": "text/plain" }).end("Not found");
    return;
  }
  const size = fs.statSync(file).size;
  const headers = { "content-type": types[path.extname(file)] ?? "application/octet-stream", "accept-ranges": "bytes" };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  if (range) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) {
      res.writeHead(416, { "content-range": `bytes */${size}` }).end();
      return;
    }
    res.writeHead(206, { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { ...headers, "content-length": size });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(file).pipe(res);
});

const port = Number(process.env.PORT) || 3599;
server.listen(port, () => console.log(`Presentation site: http://localhost:${port}`));
