// The pure half of the records backend: turning a record's raw files into
// data. Shared by the app (./index.ts reads the files from disk) and the
// public shared page (src/lib/sharing/snapshot.ts gets them from the
// Worker), so the page can never drift from the app. Relative imports
// only, so `npm test` runs it directly. Missing or corrupt is just absent,
// never a crash.

import type { Scorecard, ScorecardItem } from "../scorecard/index.ts";
import type { QuestionAnalysis, QuestionAnswerPair } from "../questionAnalysis/index.ts";
import { CLIENT_CARD_FIELDS, type ClientCard } from "../clientCard/index.ts";

// Structured fields persisted in meta.json. `state` is stored as whatever
// string was last written (or null) — this module doesn't know about the
// CallState union, that validation belongs to the UI layer that owns it.
export type RecordMetaFields = {
  title: string;
  date: string;
  closedDate: string | null;
  state: string | null;
  offeredAmount: number | null;
  offeredCurrency: string | null;
  description: string;
  // Whether the user has personally reviewed/analyzed this call.
  reviewed: boolean;
  // How many times this record has been opened in Performance Review.
  openCount: number;
};

function parseJsonObject(text: string): Record<string, unknown> | null {
  try {
    const raw: unknown = JSON.parse(text);
    return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function emptyMeta(title: string): RecordMetaFields {
  return {
    title,
    date: "",
    closedDate: null,
    state: null,
    offeredAmount: null,
    offeredCurrency: null,
    description: "",
    reviewed: false,
    openCount: 0,
  };
}

export function parseMeta(text: string): RecordMetaFields | null {
  const candidate = parseJsonObject(text) as Partial<RecordMetaFields> | null;
  if (!candidate || typeof candidate.title !== "string" || typeof candidate.date !== "string") return null;
  return {
    title: candidate.title,
    date: candidate.date,
    closedDate: typeof candidate.closedDate === "string" ? candidate.closedDate : null,
    state: typeof candidate.state === "string" ? candidate.state : null,
    offeredAmount: typeof candidate.offeredAmount === "number" ? candidate.offeredAmount : null,
    offeredCurrency: typeof candidate.offeredCurrency === "string" ? candidate.offeredCurrency : null,
    description: typeof candidate.description === "string" ? candidate.description : "",
    reviewed: typeof candidate.reviewed === "boolean" ? candidate.reviewed : false,
    openCount: typeof candidate.openCount === "number" ? candidate.openCount : 0,
  };
}

export function parseScorecard(text: string): Scorecard | null {
  const candidate = parseJsonObject(text) as Partial<Scorecard> | null;
  if (!candidate || typeof candidate.generatedAt !== "string" || !Array.isArray(candidate.items)) return null;

  const items: ScorecardItem[] = [];
  for (const entry of candidate.items) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Partial<ScorecardItem>;
    if (
      typeof item.criterion !== "string" ||
      item.criterion === "" ||
      typeof item.rating !== "number" ||
      item.rating < 0 ||
      item.rating > 4 ||
      typeof item.reasoning !== "string"
    ) {
      continue;
    }
    // Tolerant upgrade from the pre-multi-timestamp shape: a persisted
    // `timestampSeconds: number | null` becomes a one- (or zero-) entry
    // `timestamps` array; already-upgraded files just keep their array.
    const legacyTimestamp = (item as { timestampSeconds?: unknown }).timestampSeconds;
    const timestamps = Array.isArray(item.timestamps)
      ? item.timestamps.filter((value): value is number => typeof value === "number")
      : typeof legacyTimestamp === "number"
        ? [legacyTimestamp]
        : [];
    items.push({
      criterion: item.criterion,
      rating: item.rating as ScorecardItem["rating"],
      reasoning: item.reasoning,
      timestamps,
    });
  }
  if (items.length === 0) return null;

  return {
    generatedAt: candidate.generatedAt,
    items,
    summary: typeof candidate.summary === "string" ? candidate.summary : "",
  };
}

export function parseQuestionAnalysis(text: string): QuestionAnalysis | null {
  const candidate = parseJsonObject(text) as Partial<QuestionAnalysis> | null;
  if (!candidate || typeof candidate.generatedAt !== "string" || !Array.isArray(candidate.pairs)) return null;

  const pairs: QuestionAnswerPair[] = [];
  for (const entry of candidate.pairs) {
    if (!entry || typeof entry !== "object") continue;
    const pair = entry as Partial<QuestionAnswerPair>;
    if (typeof pair.question !== "string" || pair.question === "" || typeof pair.answer !== "string") continue;
    pairs.push({
      question: pair.question,
      answer: pair.answer,
      timestampSeconds: typeof pair.timestampSeconds === "number" ? pair.timestampSeconds : null,
    });
  }
  if (pairs.length === 0) return null;

  return { generatedAt: candidate.generatedAt, pairs };
}

// A missing individual field just reads as empty.
export function parseClientCard(text: string): ClientCard | null {
  const candidate = parseJsonObject(text);
  if (!candidate || typeof candidate.generatedAt !== "string") return null;
  const card = { generatedAt: candidate.generatedAt } as ClientCard;
  for (const { key } of CLIENT_CARD_FIELDS) {
    card[key] = typeof candidate[key] === "string" ? (candidate[key] as string) : "";
  }
  return card;
}
