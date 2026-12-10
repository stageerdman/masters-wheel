import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { refsHeadIsBehind } from "./build-freshness.mjs";

function repo() {
  const dir = mkdtempSync(path.join(tmpdir(), "freshness-"));
  const git = (...args) => {
    const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: dir, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
  };
  git("init", "-q", "-b", "main");
  git("commit", "-q", "--allow-empty", "-m", "base");
  return { dir, git, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test("a side branch cut before main moved on is behind main", () => {
  const { dir, git, done } = repo();
  git("branch", "side");
  git("commit", "-q", "--allow-empty", "-m", "share icon lands on main");
  git("checkout", "-q", "side");
  git("commit", "-q", "--allow-empty", "-m", "side work");
  assert.deepEqual(refsHeadIsBehind(dir), ["main"]);
  done();
});

test("a branch that merged main is not behind", () => {
  const { dir, git, done } = repo();
  git("checkout", "-q", "-b", "side");
  git("checkout", "-q", "main");
  git("commit", "-q", "--allow-empty", "-m", "main moves");
  git("checkout", "-q", "side");
  git("merge", "-q", "--no-edit", "main");
  assert.deepEqual(refsHeadIsBehind(dir), []);
  done();
});

test("refs that don't exist (no origin) are ignored", () => {
  const { dir, done } = repo();
  assert.deepEqual(refsHeadIsBehind(dir, ["main", "origin/main"]), []);
  done();
});
