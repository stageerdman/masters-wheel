// Run with `npm test`. Share control words (SPEC Part 1), the snapshot ->
// record parse shared with the app, and what a viewer sees.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buttonLabel, iconLabel, problemLabel, shareView } from "./shareText.ts";
import { hasChanged, snapshotToRecord } from "./snapshot.ts";
import { visibleKinds } from "./readOnly.ts";
import { parseMeta, parseScorecard } from "../records/parse.ts";

const UI = { confirming: false, justCopied: false, justStopped: false, copyFailed: false };
const status = (state, extra = {}) => ({ state, url: null, uploadPercent: null, offline: false, reason: null, linkBroken: false, ...extra });
const ALL = ["none", "notConnected", "signedOut", "waitingForUpload", "linking", "publishing", "live", "stopping", "failed"];

test("button labels follow the state", () => {
  assert.equal(buttonLabel(status("none")), "Share");
  assert.equal(buttonLabel(status("linking")), "Sharing…");
  assert.equal(buttonLabel(status("live")), "Shared");
  assert.equal(buttonLabel(status("stopping")), "Stopping…");
  assert.equal(problemLabel(status("failed")), "Share. Couldn't make the link");
  assert.equal(problemLabel(status("live", { linkBroken: true })), "Shared. The link has a problem");
  assert.equal(problemLabel(status("live")), null);
});

test("the icon's tooltip and aria-label: problem first, else the state word", () => {
  assert.equal(iconLabel(status("none")), "Share");
  assert.equal(iconLabel(status("notConnected")), "Share");
  assert.equal(iconLabel(status("waitingForUpload", { uploadPercent: 10 })), "Sharing…");
  assert.equal(iconLabel(status("publishing")), "Sharing…");
  assert.equal(iconLabel(status("live")), "Shared");
  assert.equal(iconLabel(status("live", { linkBroken: true })), "Shared. The link has a problem");
  assert.equal(iconLabel(status("stopping")), "Stopping…");
  assert.equal(iconLabel(status("failed")), "Share. Couldn't make the link");
});

test("no state shows both a primary button and a fix link", () => {
  for (const state of ALL) {
    for (const extra of [{}, { offline: true }, { linkBroken: true }, { reason: "signedOut" }]) {
      for (const ui of [UI, { ...UI, confirming: true }]) {
        const v = shareView(status(state, extra), ui);
        assert.ok(!(v.primary && v.fix), `${state} ${JSON.stringify(extra)}`);
      }
    }
  }
});

test("not connected and a broken link never offer Copy link", () => {
  for (const s of [status("notConnected"), status("live", { linkBroken: true, reason: "The video isn't in OneDrive any more." })]) {
    const v = shareView(s, UI);
    assert.notEqual(v.primary?.action, "copy");
  }
  assert.equal(shareView(status("notConnected"), UI).fix.href, "/settings?section=storage");
});

test("on the way to a link there's Cancel, never Stop sharing", () => {
  for (const s of [status("waitingForUpload", { uploadPercent: 42 }), status("linking"), status("publishing", { offline: true })]) {
    assert.equal(shareView(s, UI).secondary, "cancel");
  }
  assert.equal(shareView(status("waitingForUpload", { uploadPercent: 42 }), UI).primary.label, "Uploading to OneDrive… 42%");
  assert.equal(shareView(status("linking", { offline: true }), UI).notice.lead, "You're offline.");
});

test("live: copy, copied, couldn't copy, and the stop confirm", () => {
  assert.equal(shareView(status("live"), UI).primary.label, "Copy link");
  assert.equal(shareView(status("live"), { ...UI, justCopied: true }).primary.label, "Link copied");
  assert.equal(shareView(status("live"), { ...UI, copyFailed: true }).primary.label, "Couldn't copy. Try again");
  const confirm = shareView(status("live"), { ...UI, confirming: true });
  assert.equal(confirm.primary.action, "stop");
  assert.equal(confirm.showConsent, false);
});

test("consent shows only where a link can be made or is live", () => {
  // S9, S10: nothing can be published from here, so no consent to read.
  assert.equal(shareView(status("notConnected"), UI).showConsent, false);
  assert.equal(shareView(status("signedOut"), UI).showConsent, false);
  // S1 (Copy link creates), S12 (Try again publishes), S5 and S13 (link is live).
  assert.equal(shareView(status("none"), UI).showConsent, true);
  assert.equal(shareView(status("failed", { reason: "x" }), UI).showConsent, true);
  assert.equal(shareView(status("live"), UI).showConsent, true);
  assert.equal(shareView(status("live", { linkBroken: true, reason: "x" }), UI).showConsent, true);
});

test("after a stop, the not-shared view says so once", () => {
  assert.match(shareView(status("none"), { ...UI, justStopped: true }).stoppedLine, /^Link stopped/);
  assert.equal(shareView(status("none"), UI).stoppedLine, null);
  assert.equal(shareView(status("failed", { reason: "x" }), UI).primary.label, "Try again");
});

const FILES = {
  meta: JSON.stringify({ title: "Call A", date: "2026-12-01", state: "closed", offeredAmount: 900, offeredCurrency: "EUR", description: "d" }),
  notes: "Good opener",
  scorecard: JSON.stringify({ generatedAt: "t", items: [{ criterion: "a", rating: 3, reasoning: "r", timestampSeconds: 12 }], summary: "s" }),
  transcript: "**Ana** [00:01]\nHello",
};

test("the page reads a snapshot with the app's own parsers", () => {
  const record = snapshotToRecord({ version: 1, publishedAt: 1, files: FILES, criteria: null, video: { fileName: "hero.mov", size: 5 } }, "p1");
  const meta = parseMeta(FILES.meta);
  assert.equal(record.title, meta.title);
  assert.equal(record.state, "closed");
  assert.equal(record.offeredAmount, 900);
  assert.deepEqual(record.scorecard, parseScorecard(FILES.scorecard));
  assert.equal(record.notes, "Good opener");
  assert.deepEqual(visibleKinds(record), ["scorecard", "transcript"]);
});

test("missing, empty and broken files are just absent", () => {
  const record = snapshotToRecord(
    { version: 1, publishedAt: 1, files: { meta: "{broken", scorecard: "", victoryWall: null }, criteria: null, video: null },
    "p1",
  );
  assert.equal(record.title, "Shared review");
  assert.equal(record.scorecard, null);
  assert.equal(record.heroFileName, null);
  assert.deepEqual(visibleKinds(record), []);
  const old = snapshotToRecord({ version: 0, publishedAt: 1, files: undefined, video: null }, "p1");
  assert.equal(old.notes, "");
});

test("the page re-renders only when publishedAt changes", () => {
  const a = { publishedAt: 1 };
  assert.equal(hasChanged(null, a), true);
  assert.equal(hasChanged(a, { publishedAt: 1 }), false);
  assert.equal(hasChanged(a, { publishedAt: 2 }), true);
});
