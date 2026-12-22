// The browser edge of the performance tracker: patches EventTarget and the
// timer functions, samples frames, and exposes `window.__mwPerf`. Off unless
// localStorage["mw.perf"] === "1" (the stress script sets it, or anyone
// chasing lag in the packaged app can: no devtools needed to turn it on,
// `__mwPerf.snapshot()` reads it). See updates/2026-12-22 FIX-LAGGING - OPEN.

import { ListenerLedger, RenderCounter, TimerLedger, frameStats, type FrameStats } from "./counters";

export const PERF_FLAG = "mw.perf";
const FRAME_WINDOW = 120;

export type PerfSnapshot = {
  at: number;
  frames: FrameStats;
  heapMB: number | null;
  listeners: number;
  listenersByType: Record<string, number>;
  timers: { timeouts: number; intervals: number };
  videos: number;
  renders: Record<string, number>;
};

export type PerfTracker = { snapshot: () => PerfSnapshot; recordRender: (name: string) => void };

declare global {
  interface Window {
    __mwPerf?: PerfTracker;
  }
}

export function perfEnabled(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(PERF_FLAG) === "1";
  } catch {
    return false; // storage blocked: tracking simply stays off
  }
}

// Idempotent; returns the live tracker or null when tracking is off.
export function installPerfTracker(): PerfTracker | null {
  if (typeof window === "undefined") return null;
  if (window.__mwPerf) return window.__mwPerf;
  if (!perfEnabled()) return null;

  const listeners = new ListenerLedger();
  const timers = new TimerLedger();
  const renders = new RenderCounter();
  const gaps = watchFrames();
  patchListeners(listeners);
  patchTimers(timers);

  const tracker: PerfTracker = {
    recordRender: (name) => renders.record(name),
    snapshot: () => ({
      at: Math.round(performance.now()),
      frames: frameStats(gaps),
      heapMB: heapMB(),
      listeners: listeners.live,
      listenersByType: listeners.byType(),
      timers: timers.live,
      videos: document.querySelectorAll("video").length,
      renders: renders.snapshot(),
    }),
  };
  window.__mwPerf = tracker;
  return tracker;
}

function captureOf(options: boolean | AddEventListenerOptions | EventListenerOptions | undefined): boolean {
  return typeof options === "boolean" ? options : Boolean(options?.capture);
}

function patchListeners(ledger: ListenerLedger): void {
  const proto = EventTarget.prototype;
  const add = proto.addEventListener;
  const remove = proto.removeEventListener;
  proto.addEventListener = function (type, callback, options) {
    ledger.add(this, type, callback, captureOf(options));
    return add.call(this, type, callback, options);
  };
  proto.removeEventListener = function (type, callback, options) {
    ledger.remove(this, type, callback, captureOf(options));
    return remove.call(this, type, callback, options);
  };
}

function patchTimers(ledger: TimerLedger): void {
  const { setTimeout: st, setInterval: si, clearTimeout: ct, clearInterval: ci } = window;
  window.setTimeout = ((handler: TimerHandler, ms?: number, ...args: unknown[]) => {
    const id: number = st(
      (...a: unknown[]) => {
        ledger.fired(id);
        if (typeof handler === "function") handler(...a);
      },
      ms,
      ...args
    );
    ledger.started(id, false);
    return id;
  }) as typeof window.setTimeout;
  window.setInterval = ((handler: TimerHandler, ms?: number, ...args: unknown[]) => {
    const id = si(handler, ms, ...args);
    ledger.started(id, true);
    return id;
  }) as typeof window.setInterval;
  window.clearTimeout = ((id?: number) => {
    ledger.cleared(id);
    ct(id);
  }) as typeof window.clearTimeout;
  window.clearInterval = ((id?: number) => {
    ledger.cleared(id);
    ci(id);
  }) as typeof window.clearInterval;
}

// Rolling window of frame-to-frame gaps, fed by requestAnimationFrame.
function watchFrames(): number[] {
  const gaps: number[] = [];
  let last = performance.now();
  const tick = (now: number) => {
    gaps.push(now - last);
    if (gaps.length > FRAME_WINDOW) gaps.shift();
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return gaps;
}

// Only Chromium exposes this; WebKit returns null and the stress script
// falls back to the process's own memory.
function heapMB(): number | null {
  const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
  return memory ? Math.round(memory.usedJSHeapSize / 1048576) : null;
}
