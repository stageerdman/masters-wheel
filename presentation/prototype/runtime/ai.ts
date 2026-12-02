// Canned stand-ins for the AI commands, so the Coach, the roleplay persona
// and every generator answer with lines from the DUMMY DATA block. Runs
// after the Tauri mock, which exposes window.__MOCK_HANDLERS__ and __EMIT__.
// SPEC §4–§6: nothing here ever rejects; every generator resolves with a
// scripted success in the format its real parser reads.
import {
  callForMessage,
  callForPersona,
  formatClientCardReply,
  formatQuestionsReply,
  formatScorecardReply,
  formatWinsReply,
  kindOfPrompt,
  replyPauseMs,
  scorecardSteps,
  weakItem,
} from "./realism/steps.mjs";
import { endRun, finishStep, markPractised, nextReplyCount, startRun } from "./realism/store";

/* eslint-disable @typescript-eslint/no-explicit-any */
const w = window as any;
const data = w.PROTOTYPE_DATA ?? {};
const calls: any[] = data.calls ?? [];
const criteria: any[] = data.criteria ?? [];
const handlers = w.__MOCK_HANDLERS__;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function cycler(lines: string[] | undefined, fallback: string) {
  let i = 0;
  return () => {
    const list = lines && lines.length ? lines : [fallback];
    return list[i++ % list.length];
  };
}

const coachLine = cycler(data.coach?.replies, "Good question. Let's look at your last call together.");

// The drill a persona belongs to; Marta's (the live demo) otherwise.
function drillCall(personaName?: string) {
  return callForPersona(calls, personaName) ?? calls.find((c) => c.live) ?? calls[0];
}

function personaFor(call: any) {
  return {
    name: call?.client ?? "Client",
    background: "",
    responseLength: "short",
    emotionalOpenness: "guarded",
    languageStyle: "",
    limitingBeliefs: [],
    sourceRecordId: null,
  };
}

// §4.4: steps land one by one, then the real parser gets the full reply.
function scorecardRun(call: any): Promise<string> {
  const steps = scorecardSteps(call, criteria);
  const items = call.scorecard.items.map((it: any) => ({
    criterion: it.criterion,
    rating: it.rating,
    reasoning: it.reasoning,
    timestamps: it.at ?? [],
  }));
  startRun(call.id, steps, { summary: call.scorecard.summary, items });
  return new Promise((resolve) => {
    let at = 0;
    steps.forEach((step: any, i: number) => {
      at += step.ms;
      setTimeout(() => finishStep(i), at);
    });
    setTimeout(() => {
      resolve(formatScorecardReply(call.scorecard));
      // Let the real app save the result before the run view steps aside.
      setTimeout(endRun, 0);
    }, at);
  });
}

async function runClaudeOnce({ systemPrompt, message }: any): Promise<string> {
  const kind = kindOfPrompt(systemPrompt);
  const call = callForMessage(calls, message) ?? calls[0];
  if (kind === "scorecard") return scorecardRun(call);
  if (kind === "victoryWall") {
    await wait(3400);
    return formatWinsReply(call.victoryWall);
  }
  await wait(3500);
  if (kind === "questions") return formatQuestionsReply(call.questions);
  return formatClientCardReply(call.clientCard);
}

Object.assign(handlers, {
  // Streams the reply word by word, like the real app.
  ask_agent: async ({ jobId }: any) => {
    const text = coachLine();
    await wait(500);
    for (const word of text.split(/(?<= )/)) {
      w.__EMIT__("ask-agent-progress", { jobId, delta: word });
      await wait(35);
    }
    return { text, sessionId: "proto-coach", contextTokens: 4200, contextWindow: 200000 };
  },
  name_chat: async ({ message }: any) => String(message).slice(0, 40),
  // §6: the client answers in order; the last answer repeats.
  generate_roleplay_turn: async ({ message, persona }: any) => {
    const call = drillCall(persona?.name);
    const drill = weakItem(call)?.drill;
    const replies: string[] = drill?.replies?.length ? drill.replies : ["Go on."];
    const drillId = `drill-${call?.id}`;
    const n = message === null || message === undefined ? 1 : nextReplyCount(drillId);
    const index = Math.min(n - 1, replies.length - 1);
    const reply = replies[index];
    await wait(replyPauseMs(reply));
    if (message !== null && message !== undefined && drill && index === drill.goalReply) markPractised(drillId);
    return { thought: null, reply, sessionId: "proto-roleplay" };
  },
  generate_persona: async () => personaFor(drillCall()),
  generate_setup_reply: async () => {
    await wait(700);
    const call = drillCall();
    const item = weakItem(call);
    const name = criteria.find((c) => c.id === item?.criterion)?.name ?? "Practice";
    return {
      kind: "proposal",
      message: null,
      proposal: {
        title: `${name} drill — ${call.client}`,
        objective: item?.drill?.objective ?? "Book the next step before the call ends.",
        difficulty: "medium",
        meta: `From ${call.title}`,
        assumptions: ["They already know the price."],
      },
      sessionId: "proto-setup",
    };
  },
  generate_session_adjustment: async ({ persona: p }: any) => ({ phrase: "Ask for the date sooner.", persona: p }),
  generate_insight: async () => "You named her cost before the price. Next: ask for the date in the same breath.",
  run_claude_once: runClaudeOnce,
  // No cloud storage in the prototype: videos stay "on this Mac".
  storage_overview: async () => ({
    mode: "backup",
    connected: false,
    account: null,
    disconnecting: false,
    online: true,
    signedIn: false,
    signInPending: false,
    revoked: false,
    cloudFull: false,
    uploadBytesLeft: 0,
    pending: { toCloud: 0, toCloudBytes: 0, toMac: 0, toMacBytes: 0, freeBytes: 50e9, enoughRoom: true, shortBytes: 0 },
    videos: [],
  }),
});
