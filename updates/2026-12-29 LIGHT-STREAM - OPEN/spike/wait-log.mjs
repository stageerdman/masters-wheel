// Waits until the app log gains a line matching a pattern (after the
// current end), or a timeout. Used to follow the live run without polling by hand.
//   node spike/wait-log.mjs <regex> [timeoutSeconds]
import { readFileSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const LOG = path.join(os.homedir(), "Library/Application Support/com.erdman.masterswheel/logs/app.log");
const pattern = new RegExp(process.argv[2]);
const deadline = Date.now() + Number(process.argv[3] ?? 600) * 1000;
const start = statSync(LOG).size;

while (Date.now() < deadline) {
  const tail = readFileSync(LOG).subarray(start).toString();
  const hit = tail.split("\n").find((line) => pattern.test(line));
  if (hit) {
    console.log(hit);
    process.exit(0);
  }
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2000);
}
console.log("timeout; last lines:\n" + readFileSync(LOG).toString().split("\n").slice(-5).join("\n"));
process.exit(1);
