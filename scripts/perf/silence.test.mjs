// The perf scripts' silence guard: a page can't unmute or raise the volume.
// The video has no source, so this test itself can never make a sound.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { launchSilentWebKit, newSilentPage, assertSilent } from "./silence.mjs";

process.env.PLAYWRIGHT_BROWSERS_PATH = "0";
const HAS_BROWSERS = existsSync("node_modules/playwright-core/.local-browsers");

test("a silent page keeps every video muted at volume 0", { skip: HAS_BROWSERS ? false : "WebKit not installed for Playwright" }, async () => {
  const browser = await launchSilentWebKit();
  try {
    const page = await newSilentPage(browser);
    // A real navigation: init scripts don't run for setContent's about:blank.
    await page.route("http://silence.test/", (r) => r.fulfill({ contentType: "text/html", body: "<video></video>" }));
    await page.goto("http://silence.test/");
    const state = await page.evaluate(() => {
      const v = document.querySelector("video");
      v.muted = false;
      v.volume = 1;
      const late = document.createElement("video");
      late.muted = false;
      document.body.append(late);
      return { muted: v.muted, volume: v.volume, lateMuted: late.muted, audioContext: typeof window.AudioContext };
    });
    assert.deepEqual(state, { muted: true, volume: 0, lateMuted: true, audioContext: "undefined" });
    await assertSilent(page);
  } finally {
    await browser.close();
  }
});
