// Proof: run Generate Transcript's single-track path on a real recording.
// Mirrors src-tauri/src/transcribe.rs step for step (ffprobe track count ->
// ffmpeg extract with the same RNNoise filter + SPEECH_MP3_ARGS -> ElevenLabs
// scribe_v2 with diarize=true when there is one track -> the same token
// parsing), then hands the words to the app's own
// src/lib/transcript/dialogue.ts. Everything it writes goes to ./scratch/
// (gitignored). Usage: node diarize-real.mjs <video> [--reuse]
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { tracksToDialogueEntries } from "../../../src/lib/transcript/dialogue.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const scratch = path.join(here, "scratch");
const repoRoot = path.resolve(here, "../../..");
const NOISE_MODEL = path.join(os.homedir(), "Library/Application Support/com.erdman.masterswheel/rnnoise-model/bd.rnnn");
const SPEECH_MP3_ARGS = ["-ac", "1", "-ar", "16000", "-codec:a", "libmp3lame", "-b:a", "48k"];

function audioTrackIndexes(video) {
  const out = execFileSync("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", video]);
  return out.toString().trim().split("\n").filter(Boolean).map(Number);
}

function extractTrack(video, index, mp3) {
  const filter = fs.existsSync(NOISE_MODEL) ? ["-af", `aresample=48000,arnndn=m=${NOISE_MODEL}`] : [];
  execFileSync("ffmpeg", ["-y", "-v", "error", "-i", video, "-map", `0:${index}`, "-vn", ...filter, ...SPEECH_MP3_ARGS, mp3]);
  return filter.length > 0;
}

function elevenLabsKey() {
  const line = fs.readFileSync(path.join(repoRoot, ".env"), "utf8").split("\n").find((l) => l.startsWith("ELEVENLABS_API_KEY="));
  const key = line?.slice("ELEVENLABS_API_KEY=".length).trim().replace(/^["']|["']$/g, "");
  if (!key) throw new Error("diarize-real: ELEVENLABS_API_KEY missing from .env");
  return key;
}

// Same request as transcribe_mp3_with_elevenlabs; the key goes in on stdin.
function transcribe(mp3, diarize) {
  const args = ["-sS", "-X", "POST", "https://api.elevenlabs.io/v1/speech-to-text", "-K", "-",
    "-F", "model_id=scribe_v2", "-F", "timestamps_granularity=word", "-F", `file=@${mp3}`];
  if (diarize) args.push("-F", "diarize=true");
  const run = spawnSync("curl", args, { input: `header = "xi-api-key: ${elevenLabsKey()}"\n`, maxBuffer: 1 << 28 });
  if (run.status !== 0) throw new Error(`diarize-real: curl failed: ${run.stderr}`);
  const value = JSON.parse(run.stdout.toString());
  if (value.detail) throw new Error(`diarize-real: ElevenLabs: ${JSON.stringify(value.detail)}`);
  return value;
}

// Port of words_from_elevenlabs_response.
function wordsFromResponse(value) {
  const words = [];
  let pendingSpace = false;
  for (const token of value.words ?? []) {
    if (token.type === "spacing") { if (token.text) pendingSpace = true; continue; }
    if (token.type !== "word") continue;
    words.push({ start: token.start, end: token.end, text: token.text, leadSpace: pendingSpace, speakerId: token.speaker_id ?? null });
    pendingSpace = false;
  }
  return words;
}

const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function main() {
  const [video, flag] = process.argv.slice(2);
  fs.mkdirSync(scratch, { recursive: true });
  const responsePath = path.join(scratch, "elevenlabs-response.json");
  const tracks = audioTrackIndexes(video);
  const diarize = tracks.length === 1; // track_needs_diarization
  console.log(`audio tracks: ${tracks.length} -> diarize=${diarize}`);

  let value;
  if (flag === "--reuse" && fs.existsSync(responsePath)) {
    value = JSON.parse(fs.readFileSync(responsePath, "utf8"));
  } else {
    const mp3 = path.join(scratch, "track.mp3");
    const denoised = extractTrack(video, tracks[0], mp3);
    console.log(`extracted ${(fs.statSync(mp3).size / 1e6).toFixed(1)} MB mp3 (rnnoise ${denoised ? "on" : "off"})`);
    value = transcribe(mp3, diarize);
    fs.writeFileSync(responsePath, JSON.stringify(value));
  }

  const entries = tracksToDialogueEntries([{ index: tracks[0], name: "Speaker 1", words: wordsFromResponse(value) }]);
  const turns = {};
  const words = {};
  for (const e of entries) {
    turns[e.speaker] = (turns[e.speaker] ?? 0) + 1;
    words[e.speaker] = (words[e.speaker] ?? 0) + e.text.split(/\s+/).length;
  }
  console.log(`turns: ${entries.length}; per speaker:`, Object.keys(turns).map((s) => `${s}: ${turns[s]} turns / ${words[s]} words`).join(", "));
  const body = entries.map((e) => `**${e.speaker}** [${clock(e.seconds)}]\n${e.text}`).join("\n\n");
  fs.writeFileSync(path.join(scratch, "transcript.md"), body + "\n");
  console.log("\nfirst turns:\n" + entries.slice(0, 14).map((e) => `${e.speaker} [${clock(e.seconds)}] ${e.text.slice(0, 160)}`).join("\n"));
}

main();
