// Run with `npm test`. The performance tracker's counting rules.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ListenerLedger, RenderCounter, TimerLedger, frameStats } from "./counters.ts";

test("listeners follow EventTarget's add-once rule", () => {
  const ledger = new ListenerLedger();
  const video = {};
  const onTime = () => {};
  ledger.add(video, "timeupdate", onTime, false);
  ledger.add(video, "timeupdate", onTime, false);
  ledger.add(video, "timeupdate", onTime, true);
  assert.equal(ledger.live, 2);
  assert.deepEqual(ledger.byType(), { timeupdate: 2 });
});

test("removing an unknown or already-removed listener changes nothing", () => {
  const ledger = new ListenerLedger();
  const target = {};
  const fn = () => {};
  ledger.remove(target, "click", fn, false);
  ledger.add(target, "click", fn, false);
  ledger.remove(target, "click", fn, true);
  assert.equal(ledger.live, 1);
  ledger.remove(target, "click", fn, false);
  ledger.remove(target, "click", fn, false);
  assert.equal(ledger.live, 0);
  assert.deepEqual(ledger.byType(), {});
});

test("a null callback is ignored like the browser does", () => {
  const ledger = new ListenerLedger();
  ledger.add({}, "click", null, false);
  assert.equal(ledger.live, 0);
});

test("timeouts end when fired or cleared, intervals only when cleared", () => {
  const timers = new TimerLedger();
  timers.started(1, false);
  timers.started(2, false);
  timers.started(3, true);
  timers.fired(1);
  timers.fired(3);
  assert.deepEqual(timers.live, { timeouts: 1, intervals: 1 });
  timers.cleared(2);
  timers.cleared(3);
  assert.deepEqual(timers.live, { timeouts: 0, intervals: 0 });
});

test("frame stats: rate, long frames and worst gap", () => {
  assert.deepEqual(frameStats([16, 17, 17, 100]), { fps: 27, longFrames: 1, worstMs: 100, frames: 4 });
  assert.deepEqual(frameStats([]), { fps: 0, longFrames: 0, worstMs: 0, frames: 0 });
});

test("render counts add up per name", () => {
  const renders = new RenderCounter();
  renders.record("Hero");
  renders.record("Hero");
  renders.record("MediaPlayer");
  assert.deepEqual(renders.snapshot(), { Hero: 2, MediaPlayer: 1 });
});
