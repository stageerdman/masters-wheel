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

// A run can be flat and still unusable: the Performance Review render loop
// (FIX-LAGGING v3) redrew the page thousands of times per 20 seeks from the
// very first sample. So each sampled interval must also stay within an
// absolute budget: renders per seek for each component, and a ceiling per
// metric (e.g. keystroke latency). Returns every breach as
// { seek, metric, value, limit }.
export function findOverBudget(rows, { rendersPerSeek = {}, max = {} }) {
  return rows.slice(BASELINE_INDEX).flatMap((row, i, tail) => {
    const seeks = row.seek - (i === 0 ? rows[BASELINE_INDEX - 1].seek : tail[i - 1].seek);
    const renders = Object.entries(rendersPerSeek).map(([name, limit]) => ({
      metric: `renders.${name}/seek`,
      value: seeks > 0 ? (row.rendersThisInterval?.[name] ?? 0) / seeks : 0,
      limit,
    }));
    const ceilings = Object.entries(max).map(([metric, limit]) => ({ metric, value: row[metric], limit }));
    return [...renders, ...ceilings]
      .filter(({ value, limit }) => typeof value === "number" && value > limit)
      .map((breach) => ({ seek: row.seek, ...breach }));
  });
}

function bound(from, { up, down, ratio = 1 }) {
  if (down !== undefined) return from - down;
  return Math.max(from * ratio, from + up);
}
