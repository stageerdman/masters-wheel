// Canned stand-ins for the AI commands, so the Coach and the roleplay
// persona answer with lines from the DUMMY DATA block. Runs after the
// Tauri mock, which exposes window.__MOCK_HANDLERS__ and __EMIT__.
/* eslint-disable @typescript-eslint/no-explicit-any */
const w = window as any;
const data = w.PROTOTYPE_DATA ?? {};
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
const personaLine = cycler(data.drill?.replies, "Go on.");

const persona = {
  name: data.drill?.persona ?? "Client",
  background: "",
  responseLength: "short",
  emotionalOpenness: "guarded",
  languageStyle: "",
  limitingBeliefs: [],
  sourceRecordId: null,
};

const UNAVAILABLE = "Not available in the prototype: this runs the AI in the real app.";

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
  generate_roleplay_turn: async () => {
    await wait(900);
    return { thought: null, reply: personaLine(), sessionId: "proto-roleplay" };
  },
  generate_persona: async () => persona,
  generate_setup_reply: async () => {
    await wait(700);
    return {
      kind: "proposal",
      message: null,
      proposal: {
        title: data.drill?.name ?? "Practice drill",
        objective: data.drill?.objective ?? "Book the next step before the call ends.",
        difficulty: "medium",
        meta: data.drill?.from ?? "",
        assumptions: ["They already know the price."],
      },
      sessionId: "proto-setup",
    };
  },
  generate_session_adjustment: async ({ persona: p }: any) => ({ phrase: "Ask for the date sooner.", persona: p }),
  generate_insight: async () => "You named her cost before the price. Next: ask for the date in the same breath.",
  run_claude_once: () => Promise.reject(UNAVAILABLE),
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
