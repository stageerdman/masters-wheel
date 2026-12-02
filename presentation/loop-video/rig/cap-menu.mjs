// Stills for shots 1, 6, 7, 8 (Main Menu, chat, Training, Analytics).
// Usage: node presentation/loop-video/rig/cap-menu.mjs [onlyPrefix]
import { openStage, shot, done } from "./lib.mjs";
import { buildVfs, PETER_ID } from "./fixtures.mjs";

const only = process.argv[2];
const SPACE = "Master's Wheel/Sales";
const j = (o) => JSON.stringify(o, null, 2);

// Abstract, non-human portrait for the Coach agent (storyboard §5).
const AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
<defs><radialGradient id="g" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#f3d9a4"/><stop offset=".55" stop-color="#b9894a"/><stop offset="1" stop-color="#5c3d1c"/></radialGradient></defs>
<rect width="96" height="96" fill="#2a2420"/><circle cx="48" cy="48" r="34" fill="url(#g)"/>
<circle cx="48" cy="48" r="20" fill="none" stroke="#2a2420" stroke-width="4" opacity=".55"/>
<g stroke="#2a2420" stroke-width="4" opacity=".55">${[0, 45, 90, 135]
    .map((a) => `<line x1="48" y1="14" x2="48" y2="82" transform="rotate(${a} 48 48)"/>`)
    .join("")}</g><circle cx="48" cy="48" r="7" fill="#f3d9a4"/></svg>`);

const NOW = "2026-12-02T09:00:00.000Z";
const QUESTION = "@Coach What should I work on before Zdenek tomorrow?";
const REPLY =
  "**Your close.** With Peter you asked 14 strong questions, then ended without a date.\n\nDrill this one line before Zdenek:\n\n*“Let’s put 20 minutes in the calendar now — Thursday or Friday?”*";

function chatVfs(withReply) {
  const vfs = buildVfs("full");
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
  const messages = [{ id: "m1", role: "user", text: QUESTION, createdAt: NOW }];
  if (withReply) messages.push({ id: "m2", role: "assistant", text: REPLY, agentId: "coach", createdAt: NOW });
  vfs[`${SPACE}/chats/c1.json`] = j({
    id: "c1",
    title: "Before Zdenek",
    createdAt: NOW,
    updatedAt: NOW,
    messages,
    agentId: "coach",
    claudeSessionIds: {},
    contextUsage: {},
    tags: [{ resourceKind: "performanceReview", resourceId: PETER_ID, state: withReply ? "active" : "suggested" }],
  });
  return vfs;
}

const DRILL = "Let’s put 20 minutes in the calendar now — Thursday or Friday?";
function trainingVfs() {
  const vfs = buildVfs("full");
  vfs[`${SPACE}/training/close-drill/session.json`] = j({
    toolType: "frameDrills",
    name: "Close drill — Zdenek",
    status: "open",
    lastUpdatedAt: NOW,
    notes: "",
    clips: [],
    roleplay: null,
    learning: null,
    frameDrills: { drills: [{ id: "d1", text: DRILL, timerSeconds: 600, takes: [] }] },
  });
  return vfs;
}

const jobs = {
  async menu() {
    const { page, context } = await openStage("full", "/");
    await page.waitForTimeout(1500);
    await shot(page, "s1_menu");
    await context.close();
  },
  async analytics() {
    const { page, context } = await openStage("full", "/");
    await page.getByText("Analytics", { exact: true }).first().click();
    await page.waitForTimeout(2500);
    await shot(page, "s8_analytics");
    await context.close();
  },
  async chat() {
    const vfs = chatVfs(false);
    delete vfs[`${SPACE}/chats/c1.json`];
    // The app's own "redefine preset" (Option-drag) override, persisted in
    // localStorage: puts the assistant window centre-stage, glass over the page.
    const dock = `localStorage.setItem("ai-assistant-preset-overrides", JSON.stringify({left:{left:410,top:372,width:640,height:424}}));`;
    const { page, context } = await openStage("full", "/performance-review", { vfs, init: dock });
    await page.waitForTimeout(1000);
    // The agent reply streams through the app's real ask-agent-progress
    // event; the mock holds the stream half way for the "streaming" still.
    await page.evaluate((reply) => {
      const cut = reply.indexOf("Drill this");
      window.__MOCK_HANDLERS__.ask_agent = async ({ jobId }) => {
        const words = reply.slice(0, cut).match(/\S+\s*/g);
        for (const w of words) window.__EMIT__("ask-agent-progress", { jobId, delta: w });
        await new Promise((r) => (window.__FINISH__ = r));
        window.__EMIT__("ask-agent-progress", { jobId, delta: reply.slice(cut) });
        return { text: reply, sessionId: "s1", contextTokens: 0, contextWindow: 0 };
      };
    }, REPLY);
    await page.getByLabel("Open AI assistant").click();
    await page.waitForTimeout(1200);
    await page.locator("button[class*=AgentRosterItem]").first().click({ timeout: 5000 });
    await page.waitForTimeout(1000);
    const composer = page.locator("textarea, [contenteditable=true]").last();
    console.log("composer", await composer.evaluate((e) => e.outerHTML.slice(0, 160)));
    await composer.click();
    await page.waitForTimeout(300);
    await page.keyboard.type(QUESTION.slice(0, -9));
    await page.waitForTimeout(500);
    await shot(page, "s6_chat_ask");
    await page.keyboard.type(QUESTION.slice(-9));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1500);
    await shot(page, "s6_chat_stream");
    await page.evaluate(() => window.__FINISH__?.());
    await page.waitForTimeout(1500);
    await shot(page, "s6_chat_reply");
    await context.close();
  },
  async training() {
    const { page, context } = await openStage("full", "/training", { vfs: trainingVfs() });
    await page.waitForTimeout(1500);
    await shot(page, "s7_drill");
    await context.close();
  },
  async picker() {
    const { page, context } = await openStage("full", "/training");
    await page.waitForTimeout(1000);
    await page.getByRole("button", { name: /add|new/i }).first().click();
    await page.waitForTimeout(1500);
    await shot(page, "s7_picker");
    await page.getByText("Frame Drills", { exact: false }).last().hover();
    await page.waitForTimeout(1200);
    await shot(page, "s7_picker_hover");
    await context.close();
  },
};

for (const [name, fn] of Object.entries(jobs)) {
  if (only && !name.startsWith(only)) continue;
  try {
    await fn();
  } catch (e) {
    console.log("FAILED", name, e.message.split("\n")[0]);
  }
}
await done();
