// Is this checkout's HEAD at least as new as main? Every worktree can run
// Start, and Start installs into the one /Applications app the user opens.
// A side branch cut before a feature landed would silently replace a newer
// build with an older one (Share v2: /Applications held 94a75e5, cut before
// the Share icon reached main). Only a HEAD that contains main may install.

import { spawnSync } from "node:child_process";

export const MAIN_REFS = ["main", "origin/main"];

function git(cwd, args) {
  return spawnSync("git", args, { cwd, encoding: "utf8" });
}

function resolves(cwd, ref) {
  return git(cwd, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]).status === 0;
}

function headContains(cwd, ref) {
  return git(cwd, ["merge-base", "--is-ancestor", ref, "HEAD"]).status === 0;
}

// The refs (of those that exist here) whose commits HEAD doesn't have yet.
export function refsHeadIsBehind(cwd, refs = MAIN_REFS) {
  return refs.filter((ref) => resolves(cwd, ref) && !headContains(cwd, ref));
}
