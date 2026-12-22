// Hand proof: ask the user's own agent for a review of "Alina - Roleplay"
// the way assistant.rs does (same claude flags, same prompt framing as
// knowledge/prompt.rs, the record tagged with the plain-space id the
// user's chat really holds). Knowledge excerpts are left out: retrieval
// runs inside the app, and this proof is about the record reaching the AI.
//
// Usage: node ask-review.mjs <app binary> <space folder> <agent id> <out file>
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";

const [binary, spaceDir, agentId, outFile] = process.argv.slice(2);
const recordsRoot = path.join(spaceDir, "records");
const folder = fs.readdirSync(recordsRoot).find((name) => /1d3FCfuW/.test(name));
const taggedId = folder.replace(/ /g, " ");
const agent = JSON.parse(fs.readFileSync(path.join(spaceDir, "agents", agentId, "agent.json"), "utf8"));
const ask = "Bro zanalyzuj mi tento sales call ať vidím co musím ještě zlepšit. Jedině musíš rozpoznat kdo se ptá na co tady.";

const mcpConfig = path.join(os.tmpdir(), `mw-proof-mcp-${process.pid}.json`);
fs.writeFileSync(mcpConfig, JSON.stringify({
  mcpServers: {
    masters_wheel: {
      // claude runs from tmpdir, so a relative binary would never start.
      command: path.resolve(binary),
      args: [],
      env: {
        MASTERS_WHEEL_MCP_SERVER: "1",
        MASTERS_WHEEL_RECORDS_ROOT: recordsRoot,
        MASTERS_WHEEL_TRAINING_ROOT: path.join(spaceDir, "training"),
      },
    },
  },
}));

const allowedTools = [
  "list_performance_reviews", "get_performance_review", "search_performance_reviews",
  "list_training_sessions", "get_training_session",
].map((name) => `mcp__masters_wheel__${name}`);

const child = spawn("claude", [
  "--output-format", "stream-json", "--verbose",
  "--system-prompt", systemPrompt(agent.instructions, taggedId),
  "--permission-mode", "dontAsk",
  "--mcp-config", mcpConfig, "--strict-mcp-config",
  "--allowedTools", allowedTools.join(","),
  "--tools", "",
  "-p", "--", ask,
], { cwd: os.tmpdir(), stdio: ["ignore", "pipe", "inherit"] });

readline.createInterface({ input: child.stdout }).on("line", (line) => {
  const event = JSON.parse(line);
  for (const block of event.message?.content ?? []) {
    if (block.type === "tool_use") console.log("tool_use:", block.name, JSON.stringify(block.input).slice(0, 200));
    if (block.type === "tool_result") {
      const text = typeof block.content === "string" ? block.content : block.content?.map((part) => part.text).join("");
      console.log("tool_result:", block.is_error ? "ERROR" : "ok", `${text?.length ?? 0} chars`, (text ?? "").slice(0, 120));
    }
  }
  if (event.type === "result") {
    console.log("turns:", event.num_turns, "| is_error:", event.is_error, "| cost:", event.total_cost_usd);
    fs.writeFileSync(outFile, event.result ?? "");
    console.log("review written to", outFile, `(${(event.result ?? "").length} chars)`);
  }
});
child.on("close", () => fs.rmSync(mcpConfig, { force: true }));

// Mirrors knowledge/prompt.rs build_augmented_system_prompt (no knowledge
// chunks): the rules are read from the Rust source so they can't drift.
function systemPrompt(persona, recordId) {
  const source = fs.readFileSync(new URL("../../../src-tauri/src/knowledge/prompt.rs", import.meta.url), "utf8");
  const constant = (name) => JSON.parse(source.match(new RegExp(`const ${name}: &str = (".*?");\\n`, "s"))[1]);
  const coreRule = constant("CORE_RULE");
  const tagged = `The user currently has these Performance Review record(s) in view in this chat:\n- "Alina - Roleplay" (record_id: "${recordId}")\nIf they refer to "my call"/"this call"/"the call" without naming a different one, use one of these record_ids with get_performance_review rather than asking which call they mean.\n\n`;
  return `${coreRule}\n\n${constant("TOOL_USE_RULE")}\n\n${tagged}<persona>\n${persona}\n</persona>\n\n${coreRule}`;
}
