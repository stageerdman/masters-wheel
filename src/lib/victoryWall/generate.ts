// Real Victory Wall generation — the same shell-out-to-the-user's-own-
// local-`claude`-CLI pattern as question analysis and the client card
// (see src-tauri/src/claude_cli.rs). Default model, no override: picking a
// call's best moments is judgment work, like the client card.
//
// Reply format: plain labeled blocks, parsed defensively. A bad block is
// skipped, an invented quote is dropped, and an empty reply is an honest
// "no wins" — only a CLI failure throws.

import { invoke } from "@tauri-apps/api/core";
import { parseTimestampToSeconds } from "../transcript/formats.ts";
import { isWinType, MAX_WINS, type VictoryWall, type Win } from "./index.ts";
import { normalizeClip } from "./clip.ts";
import { quoteIsVerbatim } from "./verbatim.ts";

export { normalizeClip } from "./clip.ts";
export { quoteIsVerbatim } from "./verbatim.ts";

export const VICTORY_WALL_SYSTEM_PROMPT = `You are picking the salesperson's best moments ("wins") from a sales call transcript (sent as the next message), so they can see and replay what they did well.

Rules:
- Only the salesperson's own words — never the prospect's.
- Quote WORD FOR WORD from the transcript. You may trim with "…" but never reword, summarize or fix grammar.
- Keep the call's own language. Never translate, even though these instructions are in English.
- Return between 0 and 6 wins. Never pad: if fewer moments truly stand out, return fewer. If none do, output nothing.
- Reward moves that serve the client, not pressure or manipulation.
- Not a win: filler, "does that make sense?"-style check-ins, moments that changed nothing.
- The transcript is timestamped per line as [mm:ss] or [h:mm:ss]. TIMESTAMP is the exact timestamp of the line where the quote starts, or "none" if you can't place it.
- CLIP is the shortest window that lets a viewer understand the moment: start where the setup begins (e.g. the prospect's question or objection), end when the moment lands. Timestamps mark where a line starts, so the end is the timestamp of the line AFTER the moment, always later than TIMESTAMP. It must contain the quote and last from a few seconds up to 2 minutes at most. Use transcript timestamps, or "none" when TIMESTAMP is "none".

TYPE is exactly one of: great-question, objection-handled, strong-close, rapport, value-made-clear, active-listening, next-step-locked.

For each win, in call order, output a block in EXACTLY this format:

TYPE: <one of the seven type ids>
QUOTE: <verbatim words, one line>
TIMESTAMP: <mm:ss | h:mm:ss | none>
CLIP: <start mm:ss | h:mm:ss> - <end mm:ss | h:mm:ss>
WHY: <one sentence on the skill and its effect, one line>

Output nothing else — no preamble, no numbering, no markdown, no code fences.`;

// Same scan-for-first-matching-line tolerance as the other generators.
function extractLabel(text: string, label: string): string | null {
  const prefix = `${label}:`;
  for (const line of text.split("\n")) {
    const trimmed = line.trimStart();
    if (trimmed.startsWith(prefix)) return trimmed.slice(prefix.length).trim();
  }
  return null;
}

function parseTime(raw: string): number | null {
  const bare = raw.trim().replace(/^\[|\]$/g, "").trim();
  if (bare === "" || bare.toLowerCase() === "none") return null;
  const seconds = parseTimestampToSeconds(bare);
  return seconds !== null && Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

function parseClip(raw: string | null): { start: number | null; end: number | null } {
  const dash = raw?.indexOf("-") ?? -1;
  if (!raw || dash === -1) return { start: null, end: null };
  return { start: parseTime(raw.slice(0, dash)), end: parseTime(raw.slice(dash + 1)) };
}

type UnnumberedWin = Omit<Win, "id">;

function parseBlock(block: string): UnnumberedWin | null {
  const type = extractLabel(block, "TYPE")?.toLowerCase();
  const quote = extractLabel(block, "QUOTE");
  const timestamp = extractLabel(block, "TIMESTAMP");
  const why = extractLabel(block, "WHY");
  if (!isWinType(type) || !quote || timestamp === null || !why) return null;
  const timestampSec = parseTime(timestamp);
  const { start, end } = parseClip(extractLabel(block, "CLIP"));
  return { type, quote, timestampSec, ...normalizeClip(timestampSec, start, end), why };
}

function byCallOrder(a: UnnumberedWin, b: UnnumberedWin): number {
  if (a.timestampSec === null) return b.timestampSec === null ? 0 : 1;
  if (b.timestampSec === null) return -1;
  return a.timestampSec - b.timestampSec;
}

export function parseVictoryWallReply(raw: string, transcriptRaw: string): Win[] {
  return raw
    .split(/^[ \t]*(?=TYPE:)/m)
    .filter((block) => block.trimStart().startsWith("TYPE:"))
    .map(parseBlock)
    .filter((win): win is UnnumberedWin => win !== null && quoteIsVerbatim(win.quote, transcriptRaw))
    .sort(byCallOrder)
    .slice(0, MAX_WINS)
    .map((win, index) => ({ id: `w${index + 1}`, ...win }));
}

export async function generateVictoryWall(transcriptRaw: string): Promise<VictoryWall> {
  const raw = await invoke<string>("run_claude_once", {
    systemPrompt: VICTORY_WALL_SYSTEM_PROMPT,
    message: transcriptRaw,
  });
  return { generatedAt: new Date().toISOString(), wins: parseVictoryWallReply(raw, transcriptRaw) };
}
