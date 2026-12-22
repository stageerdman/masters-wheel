// Fingerprints a record's files (sha256 + speaker count of transcript.md) so
// a before/after ⟳ Regenerate can be compared: only transcript.md may change.
// Usage: node record-fingerprint.mjs <records root> <id fragment>
// (the fragment avoids typing the folder's NBSP / en dash).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const [root, fragment] = process.argv.slice(2);
const folder = fs.readdirSync(root).find((name) => name.includes(fragment));
if (!folder) throw new Error(`record-fingerprint: no record matching "${fragment}" in ${root}`);
const dir = path.join(root, folder);

for (const name of fs.readdirSync(dir).sort()) {
  const bytes = fs.readFileSync(path.join(dir, name));
  const sha = crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  const speakers = name === "transcript.md" ? ` speakers=${[...new Set(bytes.toString().match(/^\*\*[^*]+\*\*/gm) ?? [])].join(",")}` : "";
  console.log(`${sha}  ${String(bytes.length).padStart(7)}  ${name}${speakers}`);
}
