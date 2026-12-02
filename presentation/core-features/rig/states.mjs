// Opens the real app (next dev on :3599, Tauri mock, fixture file system)
// in the exact state each core-feature visual is cut from.
// All data is invented; the only client names are the cleared fixture names
// Peter Ondrus and Zdenek Neumann.
import { openStage } from "../../loop-video/rig/lib.mjs";
import { buildVfs, PETER_SCORECARD, PETER_ID, SPACE, NOW } from "../../loop-video/rig/fixtures.mjs";

const VIEW = { w: 1440, h: 900, scale: 2 };
const j = (o) => JSON.stringify(o, null, 2);
const split = (key, top) =>
  `try{localStorage.setItem(${JSON.stringify(key)},JSON.stringify({linePx:null,bottomKind:null,activeTop:${JSON.stringify(top)}}))}catch(e){}`;

// #1 Find the miss: Peter's Scorecard, Close row expanded.
// Objection handling is Great (3), not Outstanding (spec §1: no sweep/glow).
async function scorecard() {
  const vfs = buildVfs("scorecard");
  vfs[`${SPACE}/records/${PETER_ID}/scorecard.json`] = j({
    ...PETER_SCORECARD,
    items: PETER_SCORECARD.items.map((it) => (it.criterion === "objection" ? { ...it, rating: 3 } : it)),
  });
  const s = await openStage("scorecard", "/performance-review", {
    ...VIEW,
    vfs,
    init: split("performance-review-detail-split", "scorecard"),
  });
  await s.page.waitForTimeout(1200);
  await s.page.getByText("Close", { exact: true }).last().click();
  await s.page.mouse.move(2, 2);
  await s.page.waitForTimeout(900);
  return s;
}

// #2 Second chance: the live Close drill, round 3, all five lines.
// The persona's name is drawn as is, so it is just "Peter Ondrus".
async function roleplay() {
  const vfs = buildVfs("full", { turns: 5 });
  const key = `${SPACE}/training/close-drill/session.json`;
  const session = JSON.parse(vfs[key]);
  session.roleplay.persona.name = "Peter Ondrus";
  vfs[key] = j(session);
  const s = await openStage("full", "/training", {
    ...VIEW,
    vfs,
    init: split("chat-roleplay-detail-split-close-drill", "notes"),
  });
  await s.page.waitForTimeout(1500);
  return s;
}

// #3 Only real calls count: 11 closed of 23 closed-or-lost = 48 %.
// The base fixture has 2 closed + 1 failed; add 9 closed + 11 failed
// (invented companies), plus two training calls that must not count.
const CLOSED = ["Halden Freight", "Orbis Dental", "Kestrel Labs", "Mosaic Retail", "Vela Energy", "Pine & Co", "Tallis Health", "Corvid Media", "Lumen Works"];
const FAILED = ["Arden Foods", "Bluefin Travel", "Cobalt Print", "Dune Hotels", "Ember Fitness", "Fjord Software", "Granite Legal", "Harbor Clinics", "Iris Optics", "Juniper Farms", "Kite Logistics"];
async function stat() {
  const vfs = buildVfs("full");
  const add = (title, i, state, amount) => {
    const d = new Date(Date.UTC(2026, 10, 20 - i)).toISOString().slice(0, 10);
    const dir = `${SPACE}/records/${d} ${title}`;
    vfs[`${dir}/meta.json`] = j({
      title, date: d, closedDate: state === "closed" ? d : null, state,
      offeredAmount: amount, offeredCurrency: amount == null ? null : "EUR",
      description: "", reviewed: true, openCount: 2,
    });
    vfs[`${dir}/transcript.md`] = `0:03 - You\n  Thanks for joining today.\n`;
  };
  CLOSED.forEach((t, i) => add(`${t} — Demo`, i, "closed", 4000 + i * 300));
  FAILED.forEach((t, i) => add(`${t} — Pricing call`, i, "failed", 3500 + i * 250));
  add("Close drill — Peter Ondrus", 0, "training", null);
  add("Opening drill", 1, "training", null);
  const s = await openStage("full", "/", { ...VIEW, vfs });
  await s.page.getByText("Analytics", { exact: true }).first().click();
  await s.page.waitForTimeout(2500);
  return s;
}

// #4 Coach: a saved chat with the Coach, tagged with the Close drill.
// No photo on the agent, so AgentAvatar draws the letter C.
async function coach() {
  const vfs = buildVfs("full", { turns: 5, coach: true });
  const akey = `${SPACE}/agents/coach/agent.json`;
  const agent = JSON.parse(vfs[akey]);
  delete agent.photoUrl;
  vfs[akey] = j(agent);
  vfs[`${SPACE}/chats/c1.json`] = j({
    id: "c1",
    title: "Before Zdenek",
    createdAt: NOW,
    updatedAt: NOW,
    agentId: "coach",
    claudeSessionIds: {},
    contextUsage: {},
    tags: [{ resourceKind: "trainingSession", resourceId: "close-drill", state: "active" }],
    messages: [
      { id: "m1", role: "user", text: "Am I ready for Zdenek?", createdAt: NOW },
      {
        id: "m2",
        role: "assistant",
        agentId: "coach",
        text: "Ask for the date before he asks for a discount.\n\n*Your line: “Thursday or Friday?”*",
        createdAt: NOW,
      },
    ],
  });
  const s = await openStage("full", "/chat", { ...VIEW, vfs });
  await s.page.waitForTimeout(800);
  // Open the saved chat from History.
  await s.page.getByText("Before Zdenek", { exact: true }).first().click();
  await s.page.getByText("Am I ready for Zdenek?").first().waitFor();
  await s.page.waitForTimeout(1200);
  return s;
}

export const STATES = { 1: scorecard, 2: roleplay, 3: stat, 4: coach };
