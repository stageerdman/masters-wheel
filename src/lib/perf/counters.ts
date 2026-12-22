// Pure bookkeeping for the opt-in performance tracker (install.ts wires it
// to the browser). No DOM here, so `node --test` covers it directly.
// Why it exists: updates/2026-12-22 FIX-LAGGING - OPEN.

type Callback = unknown;

// Live event listeners, with EventTarget's own rule: the same
// (type, callback, capture) on the same target is added only once.
export class ListenerLedger {
  private byTarget = new WeakMap<object, Map<string, Set<Callback>>>();
  private liveByType = new Map<string, number>();
  private total = 0;

  add(target: object, type: string, callback: Callback, capture: boolean): void {
    if (!callback) return;
    const set = this.slot(target, type, capture, true)!;
    if (set.has(callback)) return;
    set.add(callback);
    this.bump(type, 1);
  }

  remove(target: object, type: string, callback: Callback, capture: boolean): void {
    const set = this.slot(target, type, capture, false);
    if (!set || !set.delete(callback)) return;
    this.bump(type, -1);
  }

  get live(): number {
    return this.total;
  }

  byType(): Record<string, number> {
    return Object.fromEntries([...this.liveByType].filter(([, n]) => n > 0));
  }

  private slot(target: object, type: string, capture: boolean, create: boolean): Set<Callback> | undefined {
    let slots = this.byTarget.get(target);
    if (!slots && create) this.byTarget.set(target, (slots = new Map()));
    const key = `${type}|${capture}`;
    let set = slots?.get(key);
    if (!set && create) slots!.set(key, (set = new Set()));
    return set;
  }

  private bump(type: string, delta: number): void {
    this.total += delta;
    this.liveByType.set(type, (this.liveByType.get(type) ?? 0) + delta);
  }
}

// Live timers: a timeout lives until it fires or is cleared, an interval
// until it is cleared.
export class TimerLedger {
  private timeouts = new Set<unknown>();
  private intervals = new Set<unknown>();

  started(id: unknown, repeating: boolean): void {
    (repeating ? this.intervals : this.timeouts).add(id);
  }

  fired(id: unknown): void {
    this.timeouts.delete(id);
  }

  cleared(id: unknown): void {
    this.timeouts.delete(id);
    this.intervals.delete(id);
  }

  get live(): { timeouts: number; intervals: number } {
    return { timeouts: this.timeouts.size, intervals: this.intervals.size };
  }
}

export const LONG_FRAME_MS = 50;

export type FrameStats = { fps: number; longFrames: number; worstMs: number; frames: number };

// Frame-to-frame gaps (ms) over a sampling window → rate and jank.
export function frameStats(gapsMs: readonly number[]): FrameStats {
  const total = gapsMs.reduce((sum, gap) => sum + gap, 0);
  return {
    fps: total > 0 ? Math.round((gapsMs.length * 1000) / total) : 0,
    longFrames: gapsMs.filter((gap) => gap >= LONG_FRAME_MS).length,
    worstMs: Math.round(Math.max(0, ...gapsMs)),
    frames: gapsMs.length,
  };
}

// Render counts per component name.
export class RenderCounter {
  private counts = new Map<string, number>();

  record(name: string): void {
    this.counts.set(name, (this.counts.get(name) ?? 0) + 1);
  }

  snapshot(): Record<string, number> {
    return Object.fromEntries(this.counts);
  }
}
