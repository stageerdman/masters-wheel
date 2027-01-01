// Runs the app's real media server standalone (src-tauri/examples/
// media_server.rs) and keeps its latest open-request stats.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

export function startMediaServer(root) {
  const child = spawn("npm", ["run", "--silent", "perf:media-server", "--", root, "0"], {
    stdio: ["ignore", "pipe", "inherit"],
    detached: true, // own process group, so stop() also ends cargo's child
  });
  const stats = { active: 0, requests: 0 };
  const port = new Promise((resolve, reject) => {
    child.on("exit", (code) => reject(new Error(`media server exited (code ${code}) before binding`)));
    createInterface({ input: child.stdout }).on("line", (line) => {
      const bound = /^PORT (\d+)/.exec(line);
      if (bound) resolve(Number(bound[1]));
      const s = /^STATS active=(\d+) requests=(\d+)/.exec(line);
      if (s) Object.assign(stats, { active: Number(s[1]), requests: Number(s[2]) });
    });
  });
  return { port, stats, pid: child.pid, stop: () => stopGroup(child.pid) };
}

// Ends the server's process group; a group that is already gone is fine.
function stopGroup(pid) {
  try {
    process.kill(-pid);
  } catch (err) {
    if (err.code !== "ESRCH") throw err;
  }
}

// Milliseconds until a fresh 2-byte range request answers, or null when it
// doesn't within `timeoutMs` — what the player's next seek waits for.
export async function freshRequestMs(url, timeoutMs = 2000) {
  const start = performance.now();
  try {
    const res = await fetch(url, { headers: { Range: "bytes=0-1" }, signal: AbortSignal.timeout(timeoutMs) });
    await res.arrayBuffer();
    return Math.round(performance.now() - start);
  } catch {
    return null;
  }
}
