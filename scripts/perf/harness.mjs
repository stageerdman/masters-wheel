// Serves the stress page: the app's perf tracker (src/lib/perf/install.ts,
// bundled) plus a <video controls> on the media server URL, like
// MediaPlayer, and optionally `wins` extra <video preload="metadata"> on the
// same URL, like VictoryWall's WinCards.
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const TRACKER = fileURLToPath(new URL("../../src/lib/perf/install.ts", import.meta.url));

export async function trackerBundle() {
  const out = await build({
    stdin: {
      contents: `import { installPerfTracker } from ${JSON.stringify(TRACKER)};
        localStorage.setItem("mw.perf", "1");
        installPerfTracker();`,
      resolveDir: process.cwd(),
      loader: "ts",
    },
    bundle: true,
    write: false,
    format: "iife",
  });
  return out.outputFiles[0].text;
}

function page(tracker, videoUrl, wins) {
  const clips = Array.from({ length: wins }, (_, i) => `<video preload="metadata" muted src="${videoUrl}#t=${60 * (i + 1)},${60 * (i + 1) + 30}"></video>`);
  return `<!doctype html><html><head><script>${tracker}</script></head><body>
<video id="hero" controls muted src="${videoUrl}"></video>
${clips.join("\n")}
</body></html>`;
}

export async function startHarness(port, videoUrl, wins) {
  const html = page(await trackerBundle(), videoUrl, wins);
  const server = createServer((_, res) => {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(html);
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${port}/`, stop: () => server.close() };
}
