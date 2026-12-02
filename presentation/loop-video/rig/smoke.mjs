// Smoke test: open a route at a stage, screenshot, print unknown Tauri calls.
// node presentation/loop-video/rig/smoke.mjs <stage> <route> <name>
import { openStage, shot, mockLog, done } from "./lib.mjs";
const [stage = "full", route = "/", name = "smoke"] = process.argv.slice(2);
const { page } = await openStage(stage, route, { scale: 1 });
page.on("console", (m) => m.type() === "error" && console.log("[console]", m.text().slice(0, 300)));
await page.waitForTimeout(3000);
console.log((await page.evaluate(() => document.body.innerText)).slice(0, 400));
await shot(page, name);
console.log(JSON.stringify(await mockLog(page)));
await done();
