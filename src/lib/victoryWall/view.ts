// Pure helpers the Victory Wall element renders from (SPEC §4 "Pure
// helpers"). Kept out of the .tsx so the state table, labels and clip
// rules are tested without a React harness.

import { formatTimestamp } from "../transcript/formats.ts";
import type { VictoryWall, Win } from "./index.ts";

export type VictoryWallStatus =
  | "notRun"
  | "running"
  | "error"
  | "wins"
  | "noWins"
  | "rerunning"
  | "rerunFailed";

export function victoryWallStatus(
  data: VictoryWall | null,
  isGenerating: boolean,
  error: string | null
): VictoryWallStatus {
  if (data === null) {
    if (isGenerating) return "running";
    return error === null ? "notRun" : "error";
  }
  if (isGenerating) return "rerunning";
  if (error !== null) return "rerunFailed";
  return data.wins.length > 0 ? "wins" : "noWins";
}

export function winCountLabel(n: number): string {
  return n === 1 ? "1 win" : `${n} wins`;
}

export function winAriaLabel(typeLabel: string, timestampSec: number | null): string {
  return timestampSec === null ? `Win: ${typeLabel}` : `Win: ${typeLabel}, ${formatTimestamp(timestampSec)}`;
}

export function clipSrc(heroSrc: string, start: number, end: number): string {
  return `${heroSrc}#t=${start},${end}`;
}

export function clipLengthLabel(start: number, end: number): string {
  const length = Math.round(end - start);
  return length < 60 ? `${length} s` : formatTimestamp(length).replace(/^0/, "");
}

export function clipAriaLabel(typeLabel: string, start: number, end: number): string {
  return `Clip: ${typeLabel}, ${formatTimestamp(start)}, ${clipLengthLabel(start, end)}`;
}

export function shouldStopClip(currentTime: number, end: number): boolean {
  return currentTime >= end;
}

export function hasClip(win: Win, heroSrc: string | null): boolean {
  return heroSrc !== null && win.clipStartSec !== null && win.clipEndSec !== null;
}

// The reveal plays once, right after a successful run — never on a load
// from disk. Ids go in on success and come out once the reveal rendered.
export function addNewResult(set: ReadonlySet<string>, id: string): Set<string> {
  return new Set(set).add(id);
}

export function markRevealed(set: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(set);
  next.delete(id);
  return next;
}
