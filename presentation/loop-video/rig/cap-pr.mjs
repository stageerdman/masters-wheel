// v2 stills for shots 2–5 (Performance Review, dark).
// Usage: node presentation/loop-video/rig/cap-pr.mjs [onlyPrefix]
import { openStage, shot, box, done } from "./lib.mjs";
import { buildVfs, PETER_TRANSCRIPT } from "./fixtures.mjs";

const only = process.argv[2];
const tab = (k) =>
  `try{localStorage.setItem("performance-review-detail-split",JSON.stringify({linePx:null,bottomKind:null,activeTop:${JSON.stringify(k)}}))}catch(e){}`;
const bookmark = (page, label) => page.getByRole("button", { name: label, exact: false }).last();

// SIM (§7 shot 4): "What to train" block under the Scorecard rows, built from
// the Scorecard's own summary classes and its own accent button class.
async function addTrainBlock(page) {
  await page.evaluate(() => {
    const list = document.querySelector('[class*="Scorecard-position-module"][class*="__list"]');
    const pos = [...list.classList].find((c) => c.includes("__list"));
    const sty = document.querySelector('[class*="Scorecard-styles-module"][class*="__root"]');
    const S = [...sty.classList].find((c) => c.includes("__root")).replace("__root", "__");
    const P = pos.replace("__list", "__");
    const div = document.createElement("div");
    div.id = "sim-train";
    div.className = `${S}summary ${P}summary`;
    div.innerHTML = `<p class="${S}summaryLabel">What to train</p>
      <p class="${S}summaryText">Booking the next step</p>
      <button type="button" class="${S}generateButton" style="align-self:flex-start;margin-top:0.5rem">Take it to training</button>`;
    list.after(div);
  });
}

const jobs = {
  // Shot 2: before the drop (Zdenek's record), drop-zone highlight, after.
  async s2() {
    let { page, context } = await openStage("noPeter", "/performance-review", { init: tab("transcript") });
    await page.waitForTimeout(800);
    await shot(page, "s2_nopeter");
    await box(page, "list_row0", page.locator('[class*="VideoListItem-styles-module"][class*="__root"]').first());
    await box(page, "list", page.locator("ul").first());
    // The app's own drag-over state, from Tauri's native drag-enter event.
    await page.evaluate(() => {
      const p = { paths: ["/Users/demo/Desktop/Peter Ondrus — Discovery call.mp4"], position: { x: 600, y: 300 } };
      window.__EMIT__("tauri://drag-enter", p);
      window.__EMIT__("tauri://drag-over", p);
    });
    await page.waitForTimeout(400);
    await shot(page, "s2_dragover");
    await context.close();
    ({ page, context } = await openStage("peterNew", "/performance-review", { init: tab("transcript") }));
    await page.waitForTimeout(1500);
    await shot(page, "s2_peternew");
    await box(page, "bm_transcript", bookmark(page, "Transcript"));
    await box(page, "bm_scorecard", bookmark(page, "Scorecard"));
    await context.close();
  },
  // Shot 3: transcript cascade, 0..6 lines.
  async s3() {
    const blocks = PETER_TRANSCRIPT.trim().split("\n\n");
    for (let n = 0; n <= blocks.length; n++) {
      const transcript = n ? blocks.slice(0, n).join("\n\n") + "\n" : "0:00 - You\n  .\n";
      const { page, context } = await openStage("transcript", "/performance-review", { vfs: buildVfs("transcript", { transcript }), init: tab("transcript") });
      await page.waitForTimeout(1200);
      if (!n) await page.addStyleTag({ content: '[class*="SpeakerTranscript"] [class*="block"], [class*="SpeakerTranscript"] li { visibility: hidden !important; }' });
      await shot(page, `s3_t${n}`);
      if (n === blocks.length) await box(page, "bm_scorecard", bookmark(page, "Scorecard"));
      await context.close();
    }
  },
  // Shots 4–5: rows 0..5, Close expanded, SIM block, hover, press.
  async s4() {
    const { page, context } = await openStage("scorecard", "/performance-review", { init: tab("scorecard") });
    await page.waitForTimeout(1200);
    const rows = page.locator('[class*="ScorecardRow-styles-module"][class*="__root"]');
    const count = await rows.count();
    for (let n = 0; n <= count; n++) {
      await page.evaluate((n) => {
        document.querySelectorAll('[class*="ScorecardRow-styles-module"][class*="__root"]').forEach((r, i) => (r.style.visibility = i < n ? "" : "hidden"));
      }, n);
      await shot(page, `s4_r${n}`);
    }
    await page.getByText("Close", { exact: true }).last().click();
    await page.mouse.move(1279, 719);
    await page.waitForTimeout(500);
    await shot(page, "s4_open");
    await addTrainBlock(page);
    await page.waitForTimeout(200);
    await shot(page, "s4_train");
    const btn = page.locator("#sim-train button");
    await box(page, "train_button", btn);
    await btn.hover();
    await page.waitForTimeout(300);
    await shot(page, "s5_hover");
    await context.close();
  },
};

for (const [name, fn] of Object.entries(jobs)) {
  if (only && !name.startsWith(only)) continue;
  await fn();
}
await done();
