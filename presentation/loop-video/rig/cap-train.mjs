// v2 stills for shots 6, 8, 9, 10 (Training Room, dark).
// Usage: node presentation/loop-video/rig/cap-train.mjs [onlyPrefix]
import { openStage, shot, box, seekAnimations, done } from "./lib.mjs";
import { buildVfs } from "./fixtures.mjs";

const only = process.argv[2];

// Shot 6 SIM: the real DisciplinePicker, re-labelled with the four cards
// built from Peter's call (§7 shot 6). Same component, same CSS, same flip.
const CARDS = [
  ["Book the next step", "Close · Poor · 38:10"],
  ["Hold the price", "Value · Good · 14:32"],
  ["Name the cost", "Discovery · Great · 00:29"],
  ["Open with their world", "Opening · Great · 00:04"],
];
const DRILL = "“Let’s put 20 minutes in the calendar now. Thursday or Friday?”";

async function openPicker(page) {
  await page.getByText(/add a discipline/i).first().click();
  await page.waitForTimeout(1200);
  await page.evaluate(
    ({ CARDS, DRILL }) => {
      const root = document.querySelector('[aria-label="Choose a discipline"]');
      const q = (s) => root.querySelector(`[class*="${s}"]`);
      q("__kicker").textContent = "From Peter Ondrus — Discovery call";
      q("__title").textContent = "What do you want to train?";
      const frames = [...root.querySelectorAll("button")];
      frames.forEach((f, i) => {
        if (i >= CARDS.length) return f.remove();
        f.disabled = false;
        f.removeAttribute("aria-disabled");
        f.removeAttribute("title");
        f.className = f.className.replace(/\S*__locked/, (m) => m.replace("locked", "available"));
        const [title, src] = CARDS[i];
        f.querySelectorAll('[class*="__titleText"], [class*="__backTitle"]').forEach((e) => (e.textContent = title));
        const tt = f.querySelector('[class*="__titleText"]');
        tt.style.cssText = "white-space:normal;max-width:140px;text-align:center;line-height:1.25";
        const pill = f.querySelector('[class*="__namePill"]');
        pill.style.marginTop = "6px";
        const s = document.createElement("span");
        s.textContent = src;
        s.style.cssText = "display:block;margin-top:auto;font-size:var(--text-size-micro);letter-spacing:.02em;color:var(--discipline-cream);opacity:.85;text-align:center";
        pill.before(s);
        f.querySelector('[class*="__backDesc"]').textContent = i === 0 ? DRILL : src;
        f.querySelector('[class*="__backStatus"]').textContent = "Ready to begin";
      });
    },
    { CARDS, DRILL },
  );
  await page.waitForTimeout(300);
}

const notesTab = `localStorage.setItem("chat-roleplay-detail-split-close-drill", JSON.stringify({linePx:null,bottomKind:null,activeTop:"notes"}));`;

// Last chat row rising 12 px as it arrives (the app has no arrival motion;
// easing cubic-bezier(0.2,0,0,1) per §4), p = 0..1 already eased by caller.
async function rise(page, p) {
  await page.evaluate((p) => {
    const rows = document.querySelectorAll('[class*="RoleplayChat-position-module"][class*="__row"]');
    const last = rows[rows.length - 1];
    last.style.transform = `translateY(${(1 - p) * 12}px)`;
    last.style.opacity = String(p);
  }, p);
}
const DOTS = '[class*="thinkingDot"]';
const easeOut =(x) => 1 - Math.pow(1 - x, 3);

// Shot 9 SIM: a "Progress" view where the roleplay chat sits, dark tokens,
// Geist, the app's RatingPill and section-heading styles copied 1:1.
// window.__PROGRESS__(u) draws the state u seconds into the shot.
function installProgress() {
  const list = document.querySelector('[class*="RoleplayChat-position-module"][class*="__root"]');
  list.style.display = "none";
  const W = 300, H = 92, pts = [31, 30, 33, 39, 44, 48];
  const X = (i) => 6 + (i * (W - 12)) / 5, Y = (v) => H - 8 - ((v - 28) / 22) * (H - 16);
  const d = pts.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(" ");
  const el = document.createElement("div");
  el.id = "sim-progress";
  el.style.cssText = "flex:1;min-width:0;display:flex;gap:2.5rem;padding:2rem 2.25rem;font-family:var(--font-family-base);color:var(--color-text)";
  const pill = (label, color) =>
    `<span class="pill" style="display:inline-flex;align-items:center;padding:0.2rem 0.6rem;border-radius:999px;background:${color};color:var(--color-on-chip);font-size:var(--text-size-micro);font-weight:700;letter-spacing:0.02em">${label}</span>`;
  const row = (n, label, color) =>
    `<li class="round" style="display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:0.7rem 0;border-bottom:1px solid var(--color-border);font-size:var(--text-size-label)"><span>Round ${n} · Close</span>${pill(label, color)}</li>`;
  el.innerHTML = `
    <div style="width:210px;flex:none">
      <h4 style="margin:0 0 0.5rem;font-size:var(--text-size-micro);text-transform:uppercase;letter-spacing:0.04em;color:var(--color-text-muted);font-weight:650">Rounds</h4>
      <ul style="list-style:none;margin:0;padding:0">
        ${row(1, "Poor", "var(--color-rating-poor)")}${row(2, "Good", "var(--color-rating-good)")}${row(3, "Great", "var(--color-rating-great)")}
      </ul>
    </div>
    <div style="flex:1;min-width:0">
      <p style="margin:0;font-size:var(--text-size-label);color:var(--color-text-muted)">Close rate</p>
      <p id="sim-num" style="margin:0.15rem 0 0;font-size:64px;line-height:1;font-weight:600;letter-spacing:-0.02em;font-variant-numeric:tabular-nums">48%</p>
      <p style="margin:0.4rem 0 0;font-size:var(--text-size-label);color:var(--color-text-muted)">was 31%</p>
      <svg width="${W}" height="${H + 22}" style="display:block;margin-top:1.5rem;overflow:visible">
        <path id="sim-line" d="${d}" fill="none" stroke="var(--color-accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="0"/>
        <g id="sim-dot"><circle cx="${X(2)}" cy="${Y(33)}" r="3.5" fill="var(--color-accent)" stroke="var(--color-surface)" stroke-width="1.5"/>
        <text x="${X(2)}" y="${H + 16}" text-anchor="middle" fill="var(--color-text-muted)" style="font-size:var(--text-size-micro)">Started training</text></g>
      </svg>
    </div>`;
  list.after(el);
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const out = (x) => 1 - Math.pow(1 - x, 3);
  window.__PROGRESS__ = (u) => {
    el.querySelectorAll(".round").forEach((r, i) => {
      const p = out(clamp((u - i * 0.07) / 0.25));
      r.style.opacity = p;
    });
    const lp = out(clamp((u - 0.1) / 0.9));
    el.querySelector("#sim-line").setAttribute("stroke-dashoffset", String(1 - lp));
    el.querySelector("#sim-dot").style.opacity = clamp((lp - 0.4) / 0.15);
    const cp = out(clamp((u - 0.2) / 1.6));
    el.querySelector("#sim-num").textContent = Math.round(31 + 17 * cp) + "%";
  };
}

const COACH_Q = "@Coach Am I ready for Zdenek tomorrow?";
const COACH_A = "**Yes.** Your close went from Poor to Great in three rounds.\n\nAsk Zdenek for the date before he asks for a discount.";
const dock = `localStorage.setItem("ai-assistant-preset-overrides", JSON.stringify({left:{left:320,top:120,width:640,height:470}}));`;

const jobs = {
  async progress() {
    const { page, context } = await openStage("full", "/training", { vfs: buildVfs("full", { turns: 5 }), init: notesTab });
    await page.waitForTimeout(1000);
    await page.mouse.move(1279, 719);
    await page.evaluate(installProgress);
    for (let k = 0; k <= 54; k++) {
      await page.evaluate((u) => window.__PROGRESS__(u), k / 30);
      await shot(page, `s9_p${String(k).padStart(2, "0")}`);
    }
    await box(page, "num48", page.locator("#sim-num"));
    await context.close();
  },
  async coach() {
    const { page, context } = await openStage("full", "/training", { vfs: buildVfs("full", { turns: 5, coach: true }), init: notesTab + dock });
    await page.waitForTimeout(1000);
    await page.evaluate(installProgress);
    await page.evaluate(() => window.__PROGRESS__(5));
    await page.evaluate((reply) => {
      window.__MOCK_HANDLERS__.ask_agent = async ({ jobId }) => {
        window.__DELTA__ = (s) => window.__EMIT__("ask-agent-progress", { jobId, delta: s });
        await new Promise((r) => (window.__FINISH__ = r));
        return { text: reply, sessionId: "s1", contextTokens: 0, contextWindow: 0 };
      };
    }, COACH_A);
    await page.getByLabel("Open AI assistant").click();
    await page.waitForTimeout(1200);
    await page.locator("button[class*=AgentRosterItem]").first().click({ timeout: 5000 });
    await page.waitForTimeout(1000);
    const composer = page.locator("textarea, [contenteditable=true]").last();
    await composer.click();
    await page.keyboard.type(COACH_Q.slice(0, -1));
    await page.mouse.move(1279, 719);
    await page.waitForTimeout(400);
    await shot(page, "s10_ask");
    await page.keyboard.type("?");
    await shot(page, "s10_askq");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
    await shot(page, "s10_sent");
    const words = COACH_A.match(/\S+\s*/g);
    const N = 16;
    let sent = 0;
    for (let k = 1; k <= N; k++) {
      const upto = Math.round((words.length * k) / N);
      await page.evaluate((s) => window.__DELTA__(s), words.slice(sent, upto).join(""));
      sent = upto;
      await page.waitForTimeout(120);
      await shot(page, `s10_r${String(k).padStart(2, "0")}`);
    }
    await page.evaluate(() => window.__FINISH__());
    await page.waitForTimeout(800);
    await shot(page, "s10_done");
    await context.close();
  },
  async roleplay() {
    const { page, context } = await openStage("full", "/training", { vfs: buildVfs("full", { turns: 1 }), init: notesTab });
    await page.waitForTimeout(1000);
    // Persona turns resolve only when the shot says so.
    await page.evaluate(() => {
      window.__REPLIES__ = ["…Put that way, it’s cheaper than waiting.", "Thursday. 10 am."];
      window.__MOCK_HANDLERS__.generate_roleplay_turn = () =>
        new Promise((r) => (window.__RELEASE__ = () => r({ thought: null, reply: window.__REPLIES__.shift(), sessionId: "s" })));
    });
    await page.mouse.move(1279, 719);
    const input = page.locator('input[placeholder^="Reply to"]');
    await shot(page, "s8_0");
    await box(page, "composer", input);
    const lines = ["Fair. You said onboarding costs you two hires. Put the price next to that.", "Then let’s book 20 minutes. Thursday or Friday?"];
    for (let L = 0; L < 2; L++) {
      const text = lines[L];
      const steps = 16;
      for (let k = 1; k <= steps; k++) {
        await input.fill(text.slice(0, Math.round((text.length * k) / steps)));
        await shot(page, `s8_${L}_type${String(k).padStart(2, "0")}`);
      }
      await input.press("Enter");
      await page.waitForTimeout(150);
      for (const [i, p] of [0.34, 0.67, 1].entries()) {
        await rise(page, easeOut(p));
        await seekAnimations(page, 0, DOTS);
        await shot(page, `s8_${L}_sent${i}`);
      }
      // The app's own three-dot thinking pulse (1.1 s loop), six phases.
      for (let i = 0; i < 6; i++) {
        await seekAnimations(page, (i * 1100) / 6, DOTS);
        await shot(page, `s8_${L}_dots${i}`);
      }
      await page.evaluate(() => window.__RELEASE__());
      await page.waitForTimeout(250);
      for (const [i, p] of [0.34, 0.67, 1].entries()) {
        await rise(page, easeOut(p));
        await shot(page, `s8_${L}_reply${i}`);
      }
    }
    // SIM marker, styled like the app's own SetupThread divider note.
    await page.evaluate(() => {
      const list = document.querySelector('[class*="RoleplayChat-position-module"][class*="__list"]');
      const d = document.createElement("div");
      d.style.cssText = "display:flex;align-items:center;gap:0.75rem;margin:1.25rem 0 0.5rem;color:var(--color-status-closed)";
      const line = () => { const l = document.createElement("span"); l.style.cssText = "flex:1;height:1px;background:currentColor;opacity:.4"; return l; };
      const t = document.createElement("span");
      t.textContent = "✓ Next step booked";
      t.style.cssText = "font-size:var(--text-size-micro);font-weight:600;white-space:nowrap";
      d.append(line(), t, line());
      list.append(d);
      window.__MARK__ = d;
    });
    for (const [i, p] of [0.34, 0.67, 1].entries()) {
      await page.evaluate((p) => (window.__MARK__.style.opacity = String(p)), easeOut(p));
      await shot(page, `s8_mark${i}`);
    }
    await context.close();
  },
  async picker() {
    const { page, context } = await openStage("full", "/training", { vfs: buildVfs("full", { turns: 1 }) });
    await page.waitForTimeout(800);
    await shot(page, "s6_raw");
    await openPicker(page);
    await page.mouse.move(1279, 719);
    await page.waitForTimeout(800);
    await shot(page, "s6_cards");
    const card = page.locator('[aria-label="Choose a discipline"] button').first();
    await box(page, "card0", card);
    // Hover = the app's real 3D flip (0.65 s) + lift; 20 frames of it.
    const CARD = '[aria-label="Choose a discipline"] button:first-of-type, [aria-label="Choose a discipline"] button:first-of-type *';
    await card.hover();
    await page.evaluate(() => document.getAnimations().forEach((a) => a instanceof CSSTransition && a.pause()));
    for (let i = 0; i <= 20; i++) {
      await seekAnimations(page, i * 33.3, CARD);
      await shot(page, `s6_flip${String(i).padStart(2, "0")}`);
    }
    await page.evaluate(() => document.getAnimations().forEach((a) => a instanceof CSSTransition && a.finish()));
    // Click = the app's gold confirm flash.
    await page.clock.pauseAt(new Date("2026-12-02T10:05:00+01:00"));
    await card.click();
    await page.waitForTimeout(30);
    await page.evaluate(() => document.getAnimations().forEach((a) => a instanceof CSSTransition && a.pause()));
    for (let i = 0; i <= 8; i++) {
      await seekAnimations(page, i * 33.3, CARD);
      await shot(page, `s6_confirm${i}`);
    }
    await context.close();
  },
};

for (const [name, fn] of Object.entries(jobs)) {
  if (only && !name.startsWith(only)) continue;
  await fn();
}
await done();
