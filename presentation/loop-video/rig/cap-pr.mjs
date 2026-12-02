// Stills for shots 2–5 (Performance Review). Usage: node rig/cap-pr.mjs [only]
import { openStage, shot, done } from "./lib.mjs";
import { buildVfs, PETER_TRANSCRIPT } from "./fixtures.mjs";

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
  // Transcript cascade: the same page with 2/4/6/8 blocks of the transcript.
  async s3_casc() {
    for (const n of [2, 4, 6, 8]) {
      const vfs = buildVfs("transcript");
      const key = Object.keys(vfs).find((k) => vfs[k] === PETER_TRANSCRIPT);
      vfs[key] = PETER_TRANSCRIPT.split("\n\n").slice(0, n).join("\n\n") + "\n";
      const { page, context } = await openStage("transcript", "/performance-review", { vfs, init: tab("transcript") });
      await shot(page, `s3_casc_${n}`);
      await context.close();
    }
  },
  async s4_scorecard_open() {
    const { page, context } = await openStage("scorecard", "/performance-review", { init: tab("scorecard") });
    await page.getByText("Objection handling", { exact: false }).first().click();
    await page.waitForTimeout(700);
    await shot(page, "s4_scorecard_open");
    await context.close();
  },
  async s5_play() {
    const { page, context } = await openStage("full", "/performance-review", { init: tab("wins") });
    await page.waitForTimeout(1500);
    // Scroll the wall so w2 sits mid-pane, then play its clip (2nd card video).
    console.log(await page.evaluate(async () => {
      const vids = [...document.querySelectorAll("video")];
      const v = vids[2];
      if (!v) return "videos: " + vids.length;
      v.scrollIntoView({ block: "center" });
      v.muted = true;
      await v.play();
      return "playing " + vids.length;
    }));
    await page.waitForTimeout(3000);
    await shot(page, "s5_play");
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
