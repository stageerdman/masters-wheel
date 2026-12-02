// Stills for shots 2–5 (Performance Review). Usage: node rig/cap-pr.mjs [only]
import { openStage, shot, done } from "./lib.mjs";

const only = process.argv[2];
const tab = (k) =>
  `try{localStorage.setItem("performance-review-detail-split",JSON.stringify({linePx:null,bottomKind:null,activeTop:${JSON.stringify(k)}}))}catch(e){}`;

const jobs = {
  async s2_nopeter() {
    const { page, context } = await openStage("noPeter", "/performance-review", { init: tab("transcript") });
    await shot(page, "s2_nopeter");
    await context.close();
  },
  async s2_peternew() {
    const { page, context } = await openStage("peterNew", "/performance-review", { init: tab("transcript") });
    await shot(page, "s2_peternew");
    await context.close();
  },
  async s3_transcript() {
    const { page, context } = await openStage("transcript", "/performance-review", { init: tab("transcript") });
    await shot(page, "s3_transcript");
    await context.close();
  },
  async s4_scorecard() {
    const { page, context } = await openStage("scorecard", "/performance-review", { init: tab("scorecard") });
    await shot(page, "s4_scorecard");
    await context.close();
  },
  async s5_wall_none() {
    const { page, context } = await openStage("scorecard", "/performance-review", { init: tab("wins") });
    await shot(page, "s5_wall_none");
    await context.close();
  },
  async s5_wall() {
    const { page, context } = await openStage("full", "/performance-review", { init: tab("wins") });
    await page.waitForTimeout(1500);
    await shot(page, "s5_wall");
    await context.close();
  },
};

for (const [name, fn] of Object.entries(jobs)) {
  if (only && !name.startsWith(only)) continue;
  await fn();
}
await done();
