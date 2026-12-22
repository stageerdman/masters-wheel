// Hand proof: spawn the built app as its own MCP server (the way the
// generated --mcp-config does) and read "Alina - Roleplay" with the id
// the user's chat actually tagged (plain space where the folder has a
// no-break space). Prints a short summary of what came back.
//
// Usage: node probe-mcp.mjs <app binary> <records root>
import { spawn } from "node:child_process";
import fs from "node:fs";
import readline from "node:readline";

const [binary, recordsRoot] = process.argv.slice(2);
const folder = fs.readdirSync(recordsRoot).find((name) => /1d3FCfuW/.test(name));
const taggedId = folder.replace(/ /g, " ");

const child = spawn(binary, [], {
  env: { ...process.env, MASTERS_WHEEL_MCP_SERVER: "1", MASTERS_WHEEL_RECORDS_ROOT: recordsRoot },
  stdio: ["pipe", "pipe", "inherit"],
});
const send = (message) => child.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");

readline.createInterface({ input: child.stdout }).on("line", (line) => {
  const message = JSON.parse(line);
  if (message.id === 1) {
    send({ method: "notifications/initialized" });
    send({ id: 2, method: "tools/call", params: { name: "get_performance_review", arguments: { record_id: taggedId } } });
  }
  if (message.id === 2) {
    report(message);
    child.kill();
  }
});

send({
  id: 1,
  method: "initialize",
  params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "probe", version: "1" } },
});

function report(message) {
  const text = message.result?.content?.[0]?.text ?? JSON.stringify(message);
  console.log("isError:", message.result?.isError ?? false);
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    console.log(text);
    return;
  }
  console.log("asked id has NBSP:", taggedId.includes(" "), "| resolved has NBSP:", body.record_id.includes(" "));
  console.log("meta:", JSON.stringify(body.meta));
  for (const key of ["notes", "transcript"]) {
    const slice = body[key];
    console.log(`${key}:`, slice ? `${slice.content.length}/${slice.total_length} chars, has_more=${slice.has_more}` : "missing");
  }
  console.log("questions:", body.questions?.length ?? "missing");
  console.log("transcript head:\n" + (body.transcript?.content ?? "").slice(0, 300));
}
