// Regression guard for FIX-LAGGING v3: a short run of the real-page soak.
// The render loop it guards against broke the render budget within the
// first 20 seeks, so 40 are enough to catch it; the full 300-seek run stays
// `npm run perf:review-soak`. Needs the built app (out/) and the soak's
// record + video on this Mac; skips, with the reason, where they're missing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { missingFixtures } from "./reviewSoakFixture.mjs";

// Where PLAYWRIGHT_BROWSERS_PATH=0 keeps WebKit (npx playwright install webkit).
const HAS_BROWSERS = existsSync("node_modules/playwright-core/.local-browsers");
const missing = [...missingFixtures("out"), ...(HAS_BROWSERS ? [] : ["WebKit not installed for Playwright"])];

test("Performance Review stays smooth over 40 seeks with notes typed between", { skip: missing.join("; ") || false, timeout: 300_000 }, () => {
  const run = spawnSync(
    process.execPath,
    ["scripts/perf/review-soak.mjs", "--seeks", "40", "--tag", "guard", "--results-dir", mkdtempSync(join(tmpdir(), "mw-soak-"))],
    // A spare port of its own, so it never collides with the app or a dev server.
    { encoding: "utf8", env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: "0", PORT: "3602" } },
  );
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
});
