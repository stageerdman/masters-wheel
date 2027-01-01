import { test } from "node:test";
import assert from "node:assert/strict";
import { findGrowth, findOverBudget } from "./growth.mjs";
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

const interval = (seek, renders, over = {}) => ({ seek, rendersThisInterval: renders, keyLatencyMs: 12, ...over });
const BUDGET = { rendersPerSeek: { PerformanceReview: 20, AppHeader: 1 }, max: { keyLatencyMs: 50 } };

test("a render loop is over budget from the first interval, even when nothing grows", () => {
  const rows = [interval(0, { PerformanceReview: 9000 }), interval(20, { PerformanceReview: 3652, AppHeader: 3652 }), interval(40, { PerformanceReview: 3631 })];
  assert.deepEqual(
    findOverBudget(rows, BUDGET).map((b) => `${b.seek} ${b.metric}`),
    ["20 renders.PerformanceReview/seek", "20 renders.AppHeader/seek", "40 renders.PerformanceReview/seek"],
  );
});

test("one render per keystroke and seek is within budget; the load interval is ignored", () => {
  const rows = [interval(0, { PerformanceReview: 500, AppHeader: 50 }), interval(20, { PerformanceReview: 220 }), interval(40, { PerformanceReview: 200, AppHeader: 1 })];
  assert.deepEqual(findOverBudget(rows, BUDGET), []);
});

test("slow typing breaches its ceiling", () => {
  const rows = [interval(0, {}), interval(20, {}, { keyLatencyMs: 184 })];
  assert.deepEqual(findOverBudget(rows, BUDGET), [{ seek: 20, metric: "keyLatencyMs", value: 184, limit: 50 }]);
});

test("process memory sums a process and all its descendants", () => {
  const ps = "  1     0  9999\n 10     1  1024\n 11    10  2048\n 12    11  1024\n 20     1  5000\n";
  assert.equal(treeRssMB(ps, 10), 4);
  assert.equal(treeRssMB(ps, 1, { skip: [11], includeRoot: false }), 6);
});
