// Resident memory of a process and everything it started, in MB. WebKit
// hides the JS heap (`performance.memory`), and the media server is a Rust
// process, so the stress run measures memory from the outside with `ps`.
import { execFileSync } from "node:child_process";

export function processTreeMB(rootPid, options) {
  const table = execFileSync("ps", ["-axo", "pid=,ppid=,rss="], { encoding: "utf8" });
  return treeRssMB(table, rootPid, options);
}

// `table` is `ps -axo pid=,ppid=,rss=` output (rss in KB). `skip` leaves
// whole subtrees out; `includeRoot: false` counts only what root started.
export function treeRssMB(table, rootPid, { skip = [], includeRoot = true } = {}) {
  const procs = table
    .trim()
    .split("\n")
    .map((line) => line.trim().split(/\s+/).map(Number))
    .map(([pid, ppid, rssKB]) => ({ pid, ppid, rssKB }));
  const skipped = new Set(skip);
  const inTree = new Set([rootPid]);
  let added = true;
  while (added) {
    added = false;
    for (const p of procs) {
      if (!inTree.has(p.pid) && !skipped.has(p.pid) && inTree.has(p.ppid)) {
        inTree.add(p.pid);
        added = true;
      }
    }
  }
  if (!includeRoot) inTree.delete(rootPid);
  const kb = procs.filter((p) => inTree.has(p.pid)).reduce((sum, p) => sum + p.rssKB, 0);
  return Math.round(kb / 1024);
}
