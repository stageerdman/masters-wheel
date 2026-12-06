// The prototype's runtime stand-ins import modules only its esbuild
// bundle provides ("prototype-assets"). If the real app's TypeScript
// project includes them, `next build` fails and the app can't be rebuilt.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("the real app's tsconfig keeps the prototype out of its type check", () => {
  const tsconfig = JSON.parse(fs.readFileSync(path.join(ROOT, "tsconfig.json"), "utf8"));
  assert.ok(tsconfig.exclude.includes("presentation"), "tsconfig.json must exclude presentation/");
});
