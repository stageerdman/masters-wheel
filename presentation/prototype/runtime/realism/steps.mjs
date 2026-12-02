// Pure logic for the prototype's realism layer (SPEC §3–§7). No DOM, no
// app imports: node --test reads it directly, the bundle imports it too.

export const KIND_PHRASES = {
  scorecard: { phrase: "You are a sales-call analyst", file: "src/lib/scorecard/generate.ts" },
  victoryWall: { phrase: "picking the salesperson's best moments", file: "src/lib/victoryWall/generate.ts" },
  questions: { phrase: "extracting a clean record of questions and answers", file: "src/lib/questionAnalysis/generate.ts" },
  clientCard: { phrase: "\"client card\" that sums up", file: "src/lib/clientCard/generate.ts" },
};

// Which generator sent this system prompt, or null.
export function kindOfPrompt(systemPrompt) {
  for (const [kind, { phrase }] of Object.entries(KIND_PHRASES)) {
    if (String(systemPrompt ?? "").includes(phrase)) return kind;
  }
  return null;
}

// The first call whose first transcript line appears in the message.
export function callForMessage(calls, message) {
  const text = String(message ?? "");
  return calls.find((call) => call.transcript?.length && text.includes(call.transcript[0][2])) ?? null;
}

// mm:ss (h:mm:ss past an hour), like the app's formatTimestamp.
export function mmss(totalSeconds) {
  const whole = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(whole / 3600);
  const mm = String(Math.floor((whole % 3600) / 60)).padStart(2, "0");
  const ss = String(whole % 60).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// §4.2: the scorecard run's visible steps.
export function scorecardSteps(call, criteria) {
  return [
    { text: `Reading the call · ${Math.round(call.durationSec / 60)} min, ${call.transcript.length} lines…`, ms: 2200, lands: null },
    ...criteria.map((criterion) => ({ text: `Scoring ${criterion.name}…`, ms: 1100, lands: criterion.id })),
    { text: "Writing the summary…", ms: 1400, lands: "summary" },
  ];
}

export function totalMs(steps) {
  return steps.reduce((sum, step) => sum + step.ms, 0);
}

// §6: how long the client "thinks" before a roleplay reply.
export function replyPauseMs(text) {
  return Math.min(2500, 600 + 25 * String(text ?? "").length);
}

// §7.1: the call a scorecard row belongs to (same criterion + reasoning).
export function drillForRow(calls, item) {
  const matches = calls.filter((call) =>
    call.scorecard?.items?.some((it) => it.criterion === item.criterion && it.reasoning === item.reasoning)
  );
  if (matches.length !== 1) return null;
  const call = matches[0];
  const row = call.scorecard.items.find((it) => it.criterion === item.criterion && it.reasoning === item.reasoning);
  return row.drill ? { call, row, drill: row.drill } : null;
}

export function weakItem(call) {
  return call.scorecard.items.find((it) => it.rating <= 2) ?? null;
}

// §6: the drill whose client is this persona.
export function callForPersona(calls, personaName) {
  return calls.find((call) => call.client === personaName && weakItem(call)?.drill) ?? null;
}

// §4.4: the text the real scorecard parser reads.
export function formatScorecardReply(scorecard) {
  const blocks = scorecard.items.map((it) =>
    [
      `CRITERION: ${it.criterion}`,
      `RATING: ${it.rating}`,
      `TIMESTAMPS: ${it.at?.length ? it.at.map(mmss).join(", ") : "none"}`,
      `REASONING: ${it.reasoning.replace(/\s*\n\s*/g, " ")}`,
    ].join("\n")
  );
  return `${blocks.join("\n\n")}\n===\nSUMMARY: ${scorecard.summary}\n`;
}

// §5: the text parseVictoryWallReply reads, wins in call order.
export function formatWinsReply(wins) {
  return [...wins]
    .sort((a, b) => a.at - b.at)
    .map((w) =>
      [
        `TYPE: ${w.type}`,
        `QUOTE: ${w.quote}`,
        `TIMESTAMP: ${mmss(w.at)}`,
        `CLIP: ${mmss(Math.max(0, w.at - 2))} - ${mmss(w.at + 10)}`,
        `WHY: ${w.why}`,
      ].join("\n")
    )
    .join("\n\n");
}

export function formatQuestionsReply(questions) {
  return questions
    .map((p) => [`QUESTION: ${p.q}`, `ANSWER: ${p.a}`, `TIMESTAMP: ${p.at == null ? "none" : mmss(p.at)}`].join("\n"))
    .join("\n\n");
}

const CARD_LABELS = {
  problem: "PROBLEM",
  avoiding: "AVOIDING",
  whyNow: "WHY_NOW",
  ifNotResolved: "IF_NOT_RESOLVED",
  whyNotYet: "WHY_NOT_YET",
  offered: "OFFERED",
  nextStep: "NEXT_STEP",
};

export function formatClientCardReply(card) {
  return Object.entries(CARD_LABELS)
    .map(([key, label]) => `${label}: ${card[key] ?? "Not discussed"}`)
    .join("\n");
}

// Speakers in order of first appearance (the transcript's colour order).
export function speakerOrder(call) {
  const seen = [];
  for (const [, who] of call.transcript) if (!seen.includes(who)) seen.push(who);
  return seen;
}

// §3.2–3.3: the distinct frames of a call's video. Each frame:
// { start, end, speaker (who has the border, or null), caption (text or null) }.
export function videoFrames(call) {
  const lines = call.transcript;
  const events = new Set([0, call.durationSec]);
  const clearAt = lines.map(([sec, , text], i) => {
    const next = i + 1 < lines.length ? lines[i + 1][0] : call.durationSec;
    return Math.min(sec + Math.max(4, Math.ceil(text.length / 15)), next);
  });
  lines.forEach(([sec], i) => {
    events.add(sec);
    events.add(clearAt[i]);
  });
  const times = [...events].filter((t) => t >= 0 && t <= call.durationSec).sort((a, b) => a - b);
  const frames = [];
  for (let k = 0; k < times.length - 1; k++) {
    const start = times[k];
    const end = times[k + 1];
    let idx = -1;
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i][0] <= start) {
        idx = i;
        break;
      }
    }
    const speaker = idx === -1 ? null : lines[idx][1];
    const caption = idx !== -1 && start < clearAt[idx] ? lines[idx][2] : null;
    const prev = frames[frames.length - 1];
    if (prev && prev.speaker === speaker && prev.caption === caption) prev.end = end;
    else frames.push({ start, end, speaker, caption });
  }
  return frames;
}

// §3.4: an MP4's length in seconds, read from its `mvhd` box (no binary).
export function mp4DurationSec(bytes) {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  for (let i = 0; i + 4 <= buf.length; i++) {
    if (buf[i] === 0x6d && buf[i + 1] === 0x76 && buf[i + 2] === 0x68 && buf[i + 3] === 0x64) {
      const version = buf[i + 4];
      if (version === 1) {
        const timescale = view.getUint32(i + 24);
        const duration = Number(view.getBigUint64(i + 28));
        return duration / timescale;
      }
      return view.getUint32(i + 20) / view.getUint32(i + 16);
    }
  }
  return null;
}

export function initials(name) {
  if (name === "You") return "Y";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase())
    .slice(0, 2)
    .join("");
}
