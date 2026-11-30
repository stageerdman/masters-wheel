// Victory Wall: the salesperson's best moments of one call, each quoted
// word for word with a clip window into the session's own video. Pure
// shapes + the tolerant JSON reader for victory_wall.json — relative
// imports only, so `node --test` can load it (src/lib/records owns the
// actual disk read/write and calls parseVictoryWall). See
// docs/victory-wall/SPEC.md §4.

export type WinType =
  | "great-question"
  | "objection-handled"
  | "strong-close"
  | "rapport"
  | "value-made-clear"
  | "active-listening"
  | "next-step-locked";

export const WIN_TYPES: readonly WinType[] = [
  "great-question",
  "objection-handled",
  "strong-close",
  "rapport",
  "value-made-clear",
  "active-listening",
  "next-step-locked",
];

export type Win = {
  id: string;
  type: WinType;
  // Verbatim from the transcript; "…" marks a trim.
  quote: string;
  // Where the quote starts; null = can't be placed → no time, no clip.
  timestampSec: number | null;
  // Both null exactly when timestampSec is null (see normalizeClip).
  clipStartSec: number | null;
  clipEndSec: number | null;
  why: string;
};

export const CLIP_MIN_SEC = 3;
export const CLIP_MAX_SEC = 120;
export const MAX_WINS = 6;

export type VictoryWall = {
  generatedAt: string;
  // 0–6, call order (ascending timestampSec, nulls last).
  wins: Win[];
};

export function isWinType(value: unknown): value is WinType {
  return typeof value === "string" && (WIN_TYPES as readonly string[]).includes(value);
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseWin(entry: unknown): Win | null {
  if (!entry || typeof entry !== "object") return null;
  const win = entry as Record<string, unknown>;
  if (typeof win.id !== "string" || !isWinType(win.type)) return null;
  if (typeof win.quote !== "string" || win.quote === "" || typeof win.why !== "string") return null;
  const timestampSec = numberOrNull(win.timestampSec);
  const clipStartSec = timestampSec === null ? null : numberOrNull(win.clipStartSec);
  const clipEndSec = clipStartSec === null ? null : numberOrNull(win.clipEndSec);
  return {
    id: win.id,
    type: win.type,
    quote: win.quote,
    timestampSec,
    // A win saved without a clip window reads as a text-only card.
    clipStartSec: clipEndSec === null ? null : clipStartSec,
    clipEndSec,
    why: win.why,
  };
}

// Missing or corrupt is just "not run yet", never a crash. Unlike the QA
// reader, an empty wins list is a real, saved result ("no wins").
export function parseVictoryWall(text: string): VictoryWall | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Record<string, unknown>;
  if (typeof candidate.generatedAt !== "string" || !Array.isArray(candidate.wins)) return null;
  const wins = candidate.wins.map(parseWin).filter((win): win is Win => win !== null);
  return { generatedAt: candidate.generatedAt, wins };
}
