// Debug helper: run JS in a page at a stage and print the result.
// node presentation/loop-video/rig/probe.mjs <stage> <route> "<js expression>"
import { openStage, done } from "./lib.mjs";
const [stage, route, expr] = process.argv.slice(2);
const { page } = await openStage(stage, route, { scale: 1 });
await page.waitForTimeout(2000);
console.log(JSON.stringify(await page.evaluate(expr), null, 1));
await done();
