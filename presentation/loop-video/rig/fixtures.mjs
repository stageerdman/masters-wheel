// Fixture data for the loop video (STORYBOARD.md §5). Everything here is
// invented except the two cleared client names, Peter Ondrus and Zdenek
// Neumann. buildVfs(stage) returns { path: text } for tauri-mock.js —
// each stage is the app's storage at one moment of the film.

const ROOT = "Master's Wheel";
const FOLDER = "Sales";
const SPACE = `${ROOT}/${FOLDER}`;
export const PETER_ID = "2026-12-02 Peter Ondrus — Discovery call";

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

// Visible rows of the Performance Review list (newest first).
const VISIBLE = [
  meta("Zdenek Neumann — Intro call", "2026-11-30", "postponed", 9000),
  meta("Northwind Logistics — Demo", "2026-11-27", "closed", 8400),
  meta("Elena Varga — Renewal", "2026-11-26", "closed", 5200),
  meta("Tomas Hruby — Pricing call", "2026-11-24", "failed", 4500),
  meta("Brightline Studio — Discovery", "2026-11-23", "notQualified"),
  meta("Practice — Cold open drill", "2026-11-20", "training"),
];

// Older history so Analytics adds up to the §5 numbers (all time):
// 31 meetings, 13 closed = 62,400 EUR, 27 offers (48%), lost 18,900 EUR.
const OLDER_COMPANIES = [
  "Harbor & Pine — Demo", "Kestrel Analytics — Follow-up", "Morava Foods — Discovery",
  "Lumen Clinics — Proposal", "Quarry Labs — Demo", "Atlas Freight — Renewal",
  "Copperleaf Hotels — Pricing", "Vista Dental — Discovery", "Orbital Print — Demo",
  "Sable Legal — Proposal", "Fernwood School — Intro", "Granite Bikes — Demo",
  "Nordic Pantry — Pricing", "Pioneer HR — Discovery", "Silverline Tours — Proposal",
  "Beacon Insurance — Demo", "Delta Garden — Intro", "Riverstone Gym — Pricing",
  "Cobalt Studio — Follow-up", "Juniper Health — Demo", "Maple Accounting — Discovery",
  "Tidewater Retail — Proposal", "Summit Coaching — Intro", "Ember Coffee — Demo",
  "Willow Interiors — Pricing",
];
const OLDER_PLAN = [
  ...[4800, 3600, 5200, 4400, 3900, 4100, 5600, 3800, 4200, 4600, 4600].map((a) => ["closed", a]),
  ...[3900, 4200, 3300, 3000].map((a) => ["failed", a]),
  ...[6000, 4500, 5000, 3500, 7000, 4000, 5500, 3200].map((a) => ["postponed", a]),
  ["notQualified", null],
  ["notQualified", null],
];

function olderRecords() {
  const out = [];
  OLDER_PLAN.forEach(([state, amount], i) => {
    const day = new Date(Date.UTC(2026, 10, 18) - i * 3 * 86400000);
    const date = day.toISOString().slice(0, 10);
    out.push(meta(OLDER_COMPANIES[i], date, state, amount));
  });
  return out;
}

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

0:48 - You
  Two hires. Let's hold on to that number for a moment.

0:55 - Peter Ondrus
  Sure. It's the part nobody on the board talks about.

14:10 - Peter Ondrus
  Look, I like it, but the price is steep for us right now.

14:32 - You
  Fair. Let's put the price next to the hours you just told me you lose.

14:51 - Peter Ondrus
  Okay. Put that way, it's the timeline I'd worry about, not the price.

15:05 - You
  Then let's talk timelines.
`;

export const PETER_SCORECARD = {
  generatedAt: "2026-12-02T09:58:00.000Z",
  items: [
    {
      criterion: "opening",
      rating: 3,
      reasoning: "You opened with his world at [00:04] — the new office in Brno — before any pitch.",
      timestamps: [4],
    },
    {
      criterion: "discovery",
      rating: 3,
      reasoning: "Strong questions from [00:17]; at [00:29] Peter put his own number on the cost of waiting.",
      timestamps: [17, 29],
    },
    {
      criterion: "value",
      rating: 2,
      reasoning: "The value was clear, but it stayed general until the price came up.",
      timestamps: [48],
    },
    {
      criterion: "objection",
      rating: 4,
      reasoning:
        "Peter pushed back on price at [14:32]; you put the cost next to the hours he had already named, and he moved on to timelines.",
      timestamps: [872],
    },
    {
      criterion: "close",
      rating: 1,
      reasoning: "The call ended on timelines with no date in the calendar.",
      timestamps: [905],
    },
  ],
  summary:
    "Excellent discovery and a textbook objection save; the call ended without a booked next step.",
};

export const PETER_WALL = {
  generatedAt: "2026-12-02T09:59:00.000Z",
  wins: [
    {
      id: "w1",
      type: "rapport",
      quote: "How's the team settling into the new office in Brno?",
      timestampSec: 4,
      clipStartSec: 0,
      clipEndSec: 20,
      why: "Opened with his world, not your pitch.",
    },
    {
      id: "w2",
      type: "great-question",
      quote: "If nothing changes by March, what does that cost your team?",
      timestampSec: 29,
      clipStartSec: 17,
      clipEndSec: 48,
      why: "Made the cost of waiting his own number.",
    },
    {
      id: "w3",
      type: "objection-handled",
      quote: "Fair. Let's put the price next to the hours you just told me you lose.",
      timestampSec: 872,
      clipStartSec: 850,
      clipEndSec: 905,
      why: "Turned price into his own math.",
    },
  ],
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

const j = (o) => JSON.stringify(o, null, 2);

// stage: "noPeter" | "peterNew" | "transcript" | "scorecard" | "full"
export function buildVfs(stage = "full") {
  const vfs = {};
  vfs[`${ROOT}/spaces.json`] = j({
    spaces: [{ id: "space-sales", name: "Sales", icon: "compass", createdAt: "2026-09-01T08:00:00.000Z", folderName: FOLDER }],
    activeSpaceId: "space-sales",
  });
  vfs[`${SPACE}/settings.json`] = j(SETTINGS);
  for (const m of [...VISIBLE, ...olderRecords()]) {
    const dir = `${SPACE}/records/${m.date} ${m.title}`;
    vfs[`${dir}/meta.json`] = j(m);
    vfs[`${dir}/transcript.md`] = `0:03 - You\n  Thanks for joining today.\n`;
  }
  if (stage !== "noPeter") {
    const dir = `${SPACE}/records/${PETER_ID}`;
    vfs[`${dir}/meta.json`] = j({ ...meta("Peter Ondrus — Discovery call", "2026-12-02", null), reviewed: false, openCount: 1 });
    vfs[`${dir}/hero.mp4`] = "";
    if (stage !== "peterNew") vfs[`${dir}/transcript.md`] = PETER_TRANSCRIPT;
    if (stage === "scorecard" || stage === "full") vfs[`${dir}/scorecard.json`] = j(PETER_SCORECARD);
    if (stage === "full") vfs[`${dir}/victory_wall.json`] = j(PETER_WALL);
  }
  return vfs;
}
