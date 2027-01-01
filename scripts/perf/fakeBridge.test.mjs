import { test } from "node:test";
import assert from "node:assert/strict";
import { createBridgeHandler, FAKE_DOCUMENTS } from "./fakeBridge.mjs";

const files = {
  "/docs/Master's Wheel/spaces.json": "[]",
};
const fakeFs = {
  readText: (p) => {
    if (!(p in files)) throw new Error(`ENOENT ${p}`);
    return files[p];
  },
  list: () => [{ name: "meta.json", isDirectory: false, isFile: true, isSymlink: false }],
  exists: (p) => p in files,
};

const bridge = () => createBridgeHandler({ docRoot: "/docs", heroRecordId: "r1", fs: fakeFs });

test("reads relative and fake-absolute paths from the doc root", () => {
  const { handle } = bridge();
  assert.deepEqual(handle("plugin:fs|read_text_file", { path: "Master's Wheel/spaces.json" }), { __text: "[]" });
  assert.deepEqual(handle("plugin:fs|read_text_file", { path: `${FAKE_DOCUMENTS}/Master's Wheel/spaces.json` }), { __text: "[]" });
});

test("writes stay in memory and are read back", () => {
  const { handle, stats } = bridge();
  const options = { headers: { path: encodeURIComponent("Master's Wheel/Closer/records/r1/user_notes.md") } };
  handle("plugin:fs|write_text_file", { text: "hello" }, options);
  assert.deepEqual(handle("plugin:fs|read_text_file", { path: "Master's Wheel/Closer/records/r1/user_notes.md" }), { __text: "hello" });
  assert.equal(handle("plugin:fs|exists", { path: "Master's Wheel/Closer/records/r1/user_notes.md" }), true);
  assert.equal(stats.writes, 1);
  assert.equal(stats.writeBytes, 5);
});

test("only the hero record gets a virtual hero.mp4", () => {
  const { handle } = bridge();
  const names = (id) => handle("plugin:fs|read_dir", { path: `Master's Wheel/Closer/records/${id}` }).map((e) => e.name);
  assert.deepEqual(names("r1"), ["meta.json", "hero.mp4"]);
  assert.deepEqual(names("r2"), ["meta.json"]);
});

test("counts live listeners and unknown commands", () => {
  const { handle, stats } = bridge();
  const a = handle("plugin:event|listen", { event: "x" });
  handle("plugin:event|listen", { event: "y" });
  handle("plugin:event|unlisten", { event: "x", eventId: a });
  assert.equal(stats.liveListens, 1);
  assert.equal(handle("share_status", {}), null);
  assert.deepEqual(stats.unknownCmds, { share_status: 1 });
  assert.equal(stats.callsByCmd["plugin:event|listen"], 2);
});

test("refuses real absolute paths outside Documents", () => {
  assert.throws(() => bridge().handle("plugin:fs|read_text_file", { path: "/etc/passwd" }), /outside Documents/);
});
