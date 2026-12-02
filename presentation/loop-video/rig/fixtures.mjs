// Fixture data for the loop video v2 (docs/loop-video/STORYBOARD.md §8).
// Everything here is invented except the two cleared client names, Peter
// Ondrus and Zdenek Neumann. buildVfs(stage) returns { path: text } for
// tauri-mock.js — each stage is the app's storage at one moment of the film.

const ROOT = "Master's Wheel";
const FOLDER = "Sales";
export const SPACE = `${ROOT}/${FOLDER}`;
export const PETER_ID = "2026-12-02 Peter Ondrus — Discovery call";
export const NOW = "2026-12-02T09:00:00.000Z";
const j = (o) => JSON.stringify(o, null, 2);

function meta(title, date, state, amount = null, extra = {}) {
  return {
    title,
    date,
    closedDate: state === "closed" ? date : null,
    state,
    offeredAmount: amount,
    offeredCurrency: amount == null ? null : "EUR",
    description: "",
    reviewed: true,
    openCount: 2,
    ...extra,
  };
}

// Performance Review list under Peter's row (newest first), §8.
const VISIBLE = [
  meta("Zdenek Neumann — Intro call", "2026-11-30", "postponed", 9000),
  meta("Northwind Logistics — Demo", "2026-11-27", "closed", 8400),
  meta("Elena Varga — Renewal", "2026-11-26", "closed", 5200),
  meta("Tomas Hruby — Pricing call", "2026-11-24", "failed", 4500),
  meta("Brightline Studio — Discovery", "2026-11-23", "notQualified"),
];

// The six v1 lines, unchanged (§8).
export const PETER_TRANSCRIPT = `0:04 - You
  Peter, thanks for making the time. How's the team settling into the new office in Brno?

0:11 - Peter Ondrus
  Honestly? Chaos, but good chaos. We doubled in a year.

0:17 - You
  Doubled. So what broke first when you grew that fast?

0:22 - Peter Ondrus
  Onboarding. New people take three months to be useful.

0:29 - You
  And if nothing changes by March, what does that cost your team?

0:36 - Peter Ondrus
  …I've never put a number on it. Probably two hires' worth of time.
`;

// Opening Great · Discovery Great · Value Good · Objection handling
// Outstanding · Close Poor (ratings 1 poor, 2 good, 3 great, 4 outstanding).
// No summary: the SIM "What to train" block takes its place (§7 shot 4).
export const PETER_SCORECARD = {
  generatedAt: "2026-12-02T09:58:00.000Z",
  items: [
    { criterion: "opening", rating: 3, reasoning: "You opened with his world — the new office in Brno — before any pitch.", timestamps: [4] },
    { criterion: "discovery", rating: 3, reasoning: "Peter put his own number on the cost of waiting.", timestamps: [29] },
    { criterion: "value", rating: 2, reasoning: "The value stayed general until the price came up.", timestamps: [872] },
    { criterion: "objection", rating: 4, reasoning: "You put the price next to the hires he had already named.", timestamps: [890] },
    { criterion: "close", rating: 1, reasoning: "The call ended without a booked next step.", timestamps: [2290] },
  ],
  summary: "",
};

const SETTINGS = {
  businessDescription: "B2B onboarding software for fast-growing teams.",
  scorecardCriteria: [
    { id: "opening", name: "Opening", prompt: "Opens with the client's world." },
    { id: "discovery", name: "Discovery", prompt: "Finds the real problem and its cost." },
    { id: "value", name: "Value", prompt: "Makes the value concrete in the client's terms." },
    { id: "objection", name: "Objection handling", prompt: "Resolves objections when they appear." },
    { id: "close", name: "Close", prompt: "Ends with a booked next step." },
  ],
  scorecardSummaryPrompt: "One short sentence on the whole call.",
};

// Abstract, non-human portrait for the Coach agent (v1's avatar).
export const AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
<defs><radialGradient id="g" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#f3d9a4"/><stop offset=".55" stop-color="#b9894a"/><stop offset="1" stop-color="#5c3d1c"/></radialGradient></defs>
<rect width="96" height="96" fill="#2a2420"/><circle cx="48" cy="48" r="34" fill="url(#g)"/>
<circle cx="48" cy="48" r="20" fill="none" stroke="#2a2420" stroke-width="4" opacity=".55"/>
<g stroke="#2a2420" stroke-width="4" opacity=".55">${[0, 45, 90, 135]
    .map((a) => `<line x1="48" y1="14" x2="48" y2="82" transform="rotate(${a} 48 48)"/>`)
    .join("")}</g><circle cx="48" cy="48" r="7" fill="#f3d9a4"/></svg>`);

// Shot 8: the Close drill, live round 3. turns = how many of the table's
// lines are on screen.
export const ROLEPLAY_LINES = [
  ["persona", "Honestly, the price is still the problem."],
  ["user", "Fair. You said onboarding costs you two hires. Put the price next to that."],
  ["persona", "…Put that way, it’s cheaper than waiting."],
  ["user", "Then let’s book 20 minutes. Thursday or Friday?"],
  ["persona", "Thursday. 10 am."],
];
export const DRILL_NAME = "Close drill — Peter Ondrus";

function roleplaySession(turns) {
  const round = (n, t) => ({ id: `r${n}`, roundNumber: n, turns: t, adjustmentPhrase: null, report: null, claudeSessionId: null });
  return {
    toolType: "chatRoleplay",
    name: DRILL_NAME,
    status: "open",
    lastUpdatedAt: NOW,
    notes: "",
    clips: [],
    learning: null,
    frameDrills: null,
    roleplay: {
      phase: "live",
      setupThread: [],
      setupSessionId: null,
      scenarioTitle: DRILL_NAME,
      scenarioMeta: "From Peter Ondrus — Discovery call",
      trainingObjective: "Book the next step before the call ends.",
      difficulty: "medium",
      persona: {
        name: "Peter Ondrus · AI",
        background: "",
        responseLength: "short",
        emotionalOpenness: "guarded",
        languageStyle: "",
        limitingBeliefs: [],
        sourceRecordId: PETER_ID,
      },
      lockedAssumptions: [],
      rounds: [
        round(1, [{ id: "a", speaker: "persona", text: "The price is the problem." }]),
        round(2, [{ id: "b", speaker: "persona", text: "The price is the problem." }]),
        round(3, ROLEPLAY_LINES.slice(0, turns).map(([speaker, text], i) => ({ id: `t${i}`, speaker, text }))),
      ],
      finalReport: null,
    },
  };
}

// stage: "noPeter" | "peterNew" | "transcript" | "scorecard" | "full"
// opts.turns: add the Close drill with that many roleplay lines.
// opts.coach: add the Coach agent (and "chat" = the chat with or without reply).
export function buildVfs(stage = "full", opts = {}) {
  const vfs = {};
  vfs[`${ROOT}/spaces.json`] = j({
    spaces: [{ id: "space-sales", name: "Sales", icon: "compass", createdAt: "2026-09-01T08:00:00.000Z", folderName: FOLDER }],
    activeSpaceId: "space-sales",
  });
  vfs[`${SPACE}/settings.json`] = j(SETTINGS);
  for (const m of VISIBLE) {
    const dir = `${SPACE}/records/${m.date} ${m.title}`;
    vfs[`${dir}/meta.json`] = j(m);
    vfs[`${dir}/transcript.md`] = `0:03 - You\n  Thanks for joining today.\n`;
  }
  if (stage !== "noPeter") {
    const dir = `${SPACE}/records/${PETER_ID}`;
    vfs[`${dir}/meta.json`] = j({ ...meta("Peter Ondrus — Discovery call", "2026-12-02", null), reviewed: false, openCount: 1 });
    vfs[`${dir}/hero.mp4`] = "";
    if (stage !== "peterNew") vfs[`${dir}/transcript.md`] = opts.transcript ?? PETER_TRANSCRIPT;
    if (stage === "scorecard" || stage === "full") vfs[`${dir}/scorecard.json`] = j(PETER_SCORECARD);
  }
  if (opts.turns != null) vfs[`${SPACE}/training/close-drill/session.json`] = j(roleplaySession(opts.turns));
  if (opts.coach) {
    vfs[`${SPACE}/agents/coach/agent.json`] = j({
      name: "Coach",
      nickname: "Coach",
      nicknameLocked: true,
      description: "Reviews your calls and names the next thing to practise.",
      instructions: "You are a sales coach.",
      photoUrl: AVATAR,
      knowledgeFiles: [],
      availableSpaceIds: ["space-sales"],
    });
  }
  return vfs;
}
