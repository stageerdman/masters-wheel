import { test } from "node:test";
import assert from "node:assert/strict";
import { findGrowth } from "./growth.mjs";
import { treeRssMB } from "./processMemory.mjs";

const row = (over = {}) => ({ listeners: 23, timers: 10, videos: 1, activeRequests: 1, serverMB: 10, browserMB: 300, fps: 60, ...over });

test("a flat run has no growth", () => {
  assert.deepEqual(findGrowth([row({ listeners: 5 }), row(), row({ timers: 11 }), row({ browserMB: 380 })]), []);
});

test("leaked listeners, timers and open requests are caught", () => {
  const grown = findGrowth([row(), row(), row({ listeners: 40, timers: 30, activeRequests: 4 })]);
  assert.deepEqual(grown.map((g) => g.metric), ["listeners", "timers", "activeRequests"]);
});

test("memory may breathe but not climb", () => {
  assert.deepEqual(findGrowth([row(), row(), row({ serverMB: 29 })]), []);
  assert.deepEqual(findGrowth([row(), row(), row({ serverMB: 31, browserMB: 600 })]).map((g) => g.metric), ["serverMB", "browserMB"]);
});

test("a frame-rate drop is caught", () => {
  assert.deepEqual(findGrowth([row(), row(), row({ fps: 40 })]).map((g) => g.metric), ["fps"]);
});

test("the load-time sample is not the baseline, and missing metrics are skipped", () => {
  assert.deepEqual(findGrowth([row({ videos: 0 }), row({ browserMB: null }), row({ browserMB: 900 })]), []);
});

test("too few samples to judge means no verdict", () => {
  assert.deepEqual(findGrowth([row(), row({ listeners: 99 })]), []);
});

test("process memory sums a process and all its descendants", () => {
  const ps = "  1     0  9999\n 10     1  1024\n 11    10  2048\n 12    11  1024\n 20     1  5000\n";
  assert.equal(treeRssMB(ps, 10), 4);
  assert.equal(treeRssMB(ps, 1, { skip: [11], includeRoot: false }), 6);
});
