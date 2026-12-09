// A shared page's snapshot (built by src-tauri/src/sharing/snapshot.rs,
// served by the Worker) turned back into a record with the app's own
// parsers. Relative imports only, so `npm test` runs it directly.

import { parseClientCard, parseMeta, parseQuestionAnalysis, parseScorecard } from "../records/parse.ts";
import { parseVictoryWall } from "../victoryWall/index.ts";
import type { VideoRecord, CallState } from "../../elements/PerformanceReview/PerformanceReview.data";

export const SNAPSHOT_VERSION = 1;

type Files = Partial<Record<"meta" | "notes" | "transcript" | "scorecard" | "questionAnalysis" | "clientCard" | "victoryWall", string | null>>;

export type ShareSnapshot = {
  version: number;
  publishedAt: number;
  files: Files;
  criteria: { id: string; name: string }[] | null;
  video: { fileName: string; size: number } | null;
};

const CALL_STATES = new Set(["closed", "training", "postponed", "failed", "notQualified"]);

function parsed<T>(text: string | null | undefined, parse: (text: string) => T | null): T | null {
  return typeof text === "string" ? parse(text) : null;
}

// Newer versions may add fields; everything known is read the same way.
export function snapshotToRecord(snapshot: ShareSnapshot, id: string): VideoRecord {
  const files = snapshot.files ?? {};
  const meta = parsed(files.meta, parseMeta);
  const state = meta?.state && CALL_STATES.has(meta.state) ? (meta.state as CallState) : null;
  return {
    id,
    state,
    date: meta?.date ?? "",
    closedDate: meta?.closedDate ?? null,
    title: meta?.title || "Shared review",
    heroFileName: snapshot.video?.fileName ?? null,
    transcriptRaw: typeof files.transcript === "string" && files.transcript.trim() ? files.transcript : null,
    notes: files.notes ?? "",
    questionAnalysis: parsed(files.questionAnalysis, parseQuestionAnalysis),
    clientCard: parsed(files.clientCard, parseClientCard),
    victoryWall: parsed(files.victoryWall, parseVictoryWall),
    offeredAmount: meta?.offeredAmount ?? null,
    offeredCurrency: meta?.offeredCurrency ?? null,
    description: meta?.description ?? "",
    reviewed: false,
    openCount: 0,
    scorecard: parsed(files.scorecard, parseScorecard),
    backup: "unknown",
  };
}

// The page refetches on focus and every 60 s; it re-renders only when this is true.
export function hasChanged(shown: ShareSnapshot | null, fetched: ShareSnapshot): boolean {
  return shown === null || shown.publishedAt !== fetched.publishedAt;
}
