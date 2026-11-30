// Source-text tests (SPEC §6): the project has no React render harness, so
// the wiring rules that keep the Victory Wall one trigger + one place are
// checked against the component sources themselves.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { WIN_TYPE_META } from "../../elements/VictoryWall/VictoryWall.data.ts";

const src = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

function filesUnder(path, extension) {
  const root = new URL(`../../${path}`, import.meta.url).pathname;
  return readdirSync(root, { recursive: true })
    .map((name) => join(root, name))
    .filter((file) => statSync(file).isFile() && file.endsWith(extension));
}

const textView = src("elements/TextView/TextView.tsx");
const wall = src("elements/VictoryWall/VictoryWall.tsx");
const card = src("elements/VictoryWall/children/WinCard/WinCard.tsx");
const hook = src("elements/PerformanceReview/PerformanceReview.victoryWall.ts");

test("P1: wins sits right before the transcript in the category order", () => {
  const order = src("elements/PerformanceReview/PerformanceReview.data.ts").match(/CONTENT_KIND_ORDER[^=]*=\s*\[([^\]]*)\]/)[1];
  assert.match(order, /"wins",\s*"transcript"\s*$/);
});

test("P1/P3: TextView handles wins, checks every kind, and gives the wall the video", () => {
  assert.match(textView, /kind === "wins"/);
  assert.match(textView, /kind === "scorecard"/);
  assert.match(textView, /const exhaustive: never = kind/);
  assert.match(textView, /<VictoryWall[^>]*heroSrc=\{heroSrc\}/);
});

test("P1: no menu or header gets a Victory Wall entry", () => {
  for (const path of [...filesUnder("elements/MainMenu", ".tsx"), ...filesUnder("elements/AppHeader", ".tsx")]) {
    assert.doesNotMatch(readFileSync(path, "utf8"), /victory|\bwins\b/i, path);
  }
});

test("P1: the transcript guard comes before the generate call", () => {
  const guard = hook.indexOf("if (!transcriptRaw)");
  const call = hook.indexOf("generateRealVictoryWall(transcriptRaw)");
  assert.ok(guard > 0 && call > guard);
});

test("P3: WinCard plays only real clips, never on its own, with a hard stop", () => {
  assert.ok(card.indexOf("hasClip(") > 0 && card.indexOf("hasClip(") < card.indexOf("<video"));
  assert.match(card, /\{showClip && [^}]*\(\s*<video/);
  assert.doesNotMatch(card, /autoPlay|\bloop\b|\bmuted\b/);
  assert.match(card, /function handleTimeUpdate[\s\S]*?shouldStopClip\(/);
  assert.match(card, /src=\{clipSrc\(/);
});

test("P4: one clip at a time across the feed", () => {
  assert.match(wall, /useState<string \| null>\(null\)/);
  assert.match(wall, /isPlaying=\{playingId === win\.id\}/);
});

test("P4: a failed run leaves the old wall alone; only success adds a reveal", () => {
  const success = hook.slice(hook.indexOf(".then((fresh)"), hook.indexOf(".catch((error) => {"));
  const failure = hook.slice(hook.indexOf(".catch((error) => {"), hook.indexOf(".finally("));
  assert.match(success, /addNewResult\(/);
  assert.equal(hook.match(/addNewResult\(/g).length, 1);
  assert.doesNotMatch(failure, /setVictoryWalls/);
});

test("P4: 'no wins' stays calm: its block never uses the error style", () => {
  const noWins = wall.slice(wall.indexOf("function NoWins"), wall.indexOf("function FindingText"));
  assert.doesNotMatch(noWins, /errorText/);
});

test("P4: the reveal lives only under no-preference reduced motion; no outline anywhere", () => {
  for (const path of filesUnder("elements/VictoryWall", ".css")) {
    const css = readFileSync(path, "utf8");
    assert.doesNotMatch(css, /\boutline\b/, path);
    const motion = css.indexOf("@media (prefers-reduced-motion: no-preference)");
    const reveal = css.indexOf(".reveal");
    if (reveal !== -1) assert.ok(motion !== -1 && reveal > motion, path);
  }
});

test("P5: every button says what it does", () => {
  for (const path of filesUnder("elements/VictoryWall", ".tsx")) {
    const source = readFileSync(path, "utf8");
    for (const [, attrs, body] of source.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)) {
      assert.ok(/aria-label=/.test(attrs) || body.trim().length > 0, path);
    }
  }
  for (const [, label] of wall.matchAll(/<PrimaryButton[^>]*>([\s\S]*?)<\/PrimaryButton>/g)) {
    assert.ok(label.trim().length > 0);
  }
});

test("P3: WIN_TYPE_META has exactly the seven win types", () => {
  assert.deepEqual(Object.keys(WIN_TYPE_META).sort(), [
    "active-listening",
    "great-question",
    "next-step-locked",
    "objection-handled",
    "rapport",
    "strong-close",
    "value-made-clear",
  ]);
});
