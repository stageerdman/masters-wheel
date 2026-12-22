// Decides whether a stress run stayed flat (updates/2026-12-22 FIX-LAGGING).
// A long pause/seek session must end where it started: no extra listeners,
// timers, players or open media requests, memory within a margin, and no
// drop in frame rate. Rows are the stress script's samples, oldest first.

// How far each metric may drift from the warmed-up baseline. Counts get a
// little slack for the script's own in-flight seek watchdogs; memory gets a
// margin for media buffering, which legitimately rises and falls.
export const LIMITS = {
  listeners: { up: 2 },
  timers: { up: 2 },
  videos: { up: 0 },
  activeRequests: { up: 2 },
  serverMB: { up: 20, ratio: 1.25 },
  browserMB: { up: 150, ratio: 1.5 },
  fps: { down: 10 },
};

// The first sample is taken right after page load, before the player has
// settled; the baseline is the one after it.
const BASELINE_INDEX = 1;

// Returns every metric that grew past its limit, as { metric, from, to, limit }.
export function findGrowth(rows, limits = LIMITS) {
  if (rows.length <= BASELINE_INDEX + 1) return [];
  const baseline = rows[BASELINE_INDEX];
  const last = rows.at(-1);
  return Object.entries(limits).flatMap(([metric, limit]) => {
    const from = baseline[metric];
    const to = last[metric];
    if (typeof from !== "number" || typeof to !== "number") return [];
    const allowed = bound(from, limit);
    const grew = limit.down === undefined ? to > allowed : to < allowed;
    return grew ? [{ metric, from, to, limit: allowed }] : [];
  });
}

function bound(from, { up, down, ratio = 1 }) {
  if (down !== undefined) return from - down;
  return Math.max(from * ratio, from + up);
}
