// Local records backend — plain TS, no React. Every Performance Review
// record is a real folder on disk under the active Space's own `records/`
// folder (see src/lib/spaces) — each Space has a genuinely separate set of
// records; the folder name IS the record's id (see this update's
// wiki.md). All disk access goes through Tauri's fs plugin, scoped (see
// src-tauri/capabilities/space-data.json) to the Master's Wheel root.

import {
  copyFile,
  exists,
  mkdir,
  readDir,
  readTextFile,
  remove,
  writeTextFile,
} from "@tauri-apps/plugin-fs";
import { documentDir, join } from "@tauri-apps/api/path";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import type { Scorecard } from "@/lib/scorecard";
import type { QuestionAnalysis } from "@/lib/questionAnalysis";
import type { ClientCard } from "@/lib/clientCard";
import { parseVictoryWall, type VictoryWall } from "@/lib/victoryWall";
import { BASE_DIR, spaceRecordsDir, STORAGE_DIR_NAME } from "@/lib/spaces/paths";
import { getActiveSpace, getActiveSpaceFolder } from "@/lib/spaces/activeSpaceStore";
import { getStorageOverview, videoRemoved } from "@/lib/onedrive/storage";
import { touchShares } from "@/lib/sharing";
import { readExternalTextFile } from "@/lib/readExternalTextFile";
import {
  emptyMeta,
  parseClientCard,
  parseMeta,
  parseQuestionAnalysis,
  parseScorecard,
  type RecordMetaFields,
} from "./parse";

export type { RecordMetaFields } from "./parse";

function recordsRoot() {
  return spaceRecordsDir(getActiveSpaceFolder());
}

// Every write to a record file goes through here, so a shared page always
// hears about it (src-tauri/src/sharing re-checks and republishes).
async function writeRecordFile(path: string, text: string, options: { baseDir: typeof BASE_DIR }): Promise<void> {
  await writeTextFile(path, text, options);
  touchShares();
}

export type RecordSummary = RecordMetaFields & {
  id: string;
  heroFileName: string | null;
};

function recordDir(id: string) {
  return `${recordsRoot()}/${id}`;
}

const NOTES_FILE_NAME = "user_notes.md";

function notesPath(id: string) {
  return `${recordDir(id)}/${NOTES_FILE_NAME}`;
}

function metaPath(id: string) {
  return `${recordDir(id)}/meta.json`;
}

const TRANSCRIPT_FILE_NAME = "transcript.md";

function transcriptPath(id: string) {
  return `${recordDir(id)}/${TRANSCRIPT_FILE_NAME}`;
}

const SCORECARD_FILE_NAME = "scorecard.json";

function scorecardPath(id: string) {
  return `${recordDir(id)}/${SCORECARD_FILE_NAME}`;
}

const QUESTION_ANALYSIS_FILE_NAME = "question_analysis.json";

function questionAnalysisPath(id: string) {
  return `${recordDir(id)}/${QUESTION_ANALYSIS_FILE_NAME}`;
}

const CLIENT_CARD_FILE_NAME = "client_card.json";

function clientCardPath(id: string) {
  return `${recordDir(id)}/${CLIENT_CARD_FILE_NAME}`;
}

// A video kept only in OneDrive still has a hero name: the media server
// streams it from there (see src-tauri/src/storage).
async function findHeroFileName(id: string, cloudHeroNames: Map<string, string>): Promise<string | null> {
  try {
    const entries = await readDir(recordDir(id), { baseDir: BASE_DIR });
    const hero = entries.find((entry) => entry.isFile && entry.name.toLowerCase().startsWith("hero."));
    return hero?.name ?? cloudHeroNames.get(id) ?? null;
  } catch {
    return null;
  }
}

// Record id -> hero file name, for the active Space's cloud-only videos.
// Storage being unavailable just means no cloud videos, never a failed list.
async function cloudHeroNames(): Promise<Map<string, string>> {
  const spaceId = getActiveSpace().id;
  const overview = await getStorageOverview().catch(() => null);
  const videos = overview?.videos.filter((v) => v.spaceId === spaceId && v.state === "inCloud") ?? [];
  return new Map(videos.map((v) => [v.recordId, v.fileName]));
}

// Creates ~/Documents/Master's Wheel if it doesn't exist yet. Safe to
// call repeatedly — mkdir with recursive:true is a no-op if it's already
// there.
export async function ensureStorageRoot(): Promise<void> {
  await mkdir(recordsRoot(), { baseDir: BASE_DIR, recursive: true });
}

// One record per subfolder of the storage root. A folder with a missing
// or corrupt meta.json is skipped, not a crash — see wiki.md.
export async function listRecords(): Promise<RecordSummary[]> {
  await ensureStorageRoot();
  const entries = await readDir(recordsRoot(), { baseDir: BASE_DIR });
  const summaries: RecordSummary[] = [];
  const cloudNames = await cloudHeroNames();
  for (const entry of entries) {
    if (!entry.isDirectory) continue;
    const id = entry.name;
    let meta: RecordMetaFields | null;
    try {
      const text = await readTextFile(metaPath(id), { baseDir: BASE_DIR });
      meta = parseMeta(text);
    } catch {
      meta = null;
    }
    if (!meta) continue;
    const heroFileName = await findHeroFileName(id, cloudNames);
    summaries.push({ id, heroFileName, ...meta });
  }
  return summaries;
}

// Reads a record's notes doc. Returns "" if nothing has been written yet
// — lazy creation means no file exists until the first non-empty write.
export async function readNotes(id: string): Promise<string> {
  try {
    return await readTextFile(notesPath(id), { baseDir: BASE_DIR });
  } catch {
    return "";
  }
}

// Writes a record's notes doc. Stays lazy: an empty draft that was never
// non-empty never touches disk at all.
export async function writeNotes(id: string, text: string): Promise<void> {
  if (text === "") {
    const alreadyExists = await exists(notesPath(id), { baseDir: BASE_DIR }).catch(() => false);
    if (!alreadyExists) return;
  }
  await writeRecordFile(notesPath(id), text, { baseDir: BASE_DIR });
}

// Merges partial fields into meta.json and persists it.
export async function writeMeta(id: string, partial: Partial<RecordMetaFields>): Promise<void> {
  let current: RecordMetaFields;
  try {
    const text = await readTextFile(metaPath(id), { baseDir: BASE_DIR });
    current = parseMeta(text) ?? emptyMeta(id);
  } catch {
    current = emptyMeta(id);
  }
  const next: RecordMetaFields = { ...current, ...partial };
  await writeRecordFile(metaPath(id), JSON.stringify(next, null, 2), { baseDir: BASE_DIR });
}

// Reads a record's transcript.md. Returns null if none has been imported
// yet — this module doesn't parse it, that's src/lib/transcript's job.
export async function readTranscript(id: string): Promise<string | null> {
  try {
    return await readTextFile(transcriptPath(id), { baseDir: BASE_DIR });
  } catch {
    return null;
  }
}

// Overwrites transcript.md with already-serialized text (canonical form
// after import, or after a speaker rename).
export async function writeTranscript(id: string, text: string): Promise<void> {
  await writeRecordFile(transcriptPath(id), text, { baseDir: BASE_DIR });
}

// Reads a record's scorecard.json. Returns null if none has been
// generated yet (or the file is corrupt) — same lazy-and-tolerant pattern
// as readTranscript.
export async function readScorecard(id: string): Promise<Scorecard | null> {
  try {
    const text = await readTextFile(scorecardPath(id), { baseDir: BASE_DIR });
    return parseScorecard(text);
  } catch {
    return null;
  }
}

// Overwrites scorecard.json with a freshly generated scorecard.
export async function writeScorecard(id: string, scorecard: Scorecard): Promise<void> {
  await writeRecordFile(scorecardPath(id), JSON.stringify(scorecard, null, 2), { baseDir: BASE_DIR });
}

// Reads a record's question_analysis.json. Returns null if none has been
// generated yet (or the file is corrupt) — same lazy-and-tolerant pattern
// as readScorecard.
export async function readQuestionAnalysis(id: string): Promise<QuestionAnalysis | null> {
  try {
    const text = await readTextFile(questionAnalysisPath(id), { baseDir: BASE_DIR });
    return parseQuestionAnalysis(text);
  } catch {
    return null;
  }
}

// Overwrites question_analysis.json with a freshly generated analysis.
export async function writeQuestionAnalysis(id: string, analysis: QuestionAnalysis): Promise<void> {
  await writeRecordFile(questionAnalysisPath(id), JSON.stringify(analysis, null, 2), { baseDir: BASE_DIR });
}

const VICTORY_WALL_FILE_NAME = "victory_wall.json";

function victoryWallPath(id: string) {
  return `${recordDir(id)}/${VICTORY_WALL_FILE_NAME}`;
}

// Reads a record's victory_wall.json. Returns null if it hasn't been run
// yet (or the file is corrupt). Zero wins is a real saved result.
export async function readVictoryWall(id: string): Promise<VictoryWall | null> {
  try {
    const text = await readTextFile(victoryWallPath(id), { baseDir: BASE_DIR });
    return parseVictoryWall(text);
  } catch {
    return null;
  }
}

// Overwrites victory_wall.json with a fresh run (a re-run fully replaces it).
export async function writeVictoryWall(id: string, wall: VictoryWall): Promise<void> {
  await writeRecordFile(victoryWallPath(id), JSON.stringify(wall, null, 2), { baseDir: BASE_DIR });
}

// Reads a record's client_card.json. Returns null if none has been
// generated yet (or the file is corrupt).
export async function readClientCard(id: string): Promise<ClientCard | null> {
  try {
    const text = await readTextFile(clientCardPath(id), { baseDir: BASE_DIR });
    return parseClientCard(text);
  } catch {
    return null;
  }
}

// Overwrites client_card.json with a freshly generated card.
export async function writeClientCard(id: string, card: ClientCard): Promise<void> {
  await writeRecordFile(clientCardPath(id), JSON.stringify(card, null, 2), { baseDir: BASE_DIR });
}

// Reads an arbitrary transcript file's raw text so the caller can
// parse/validate/normalize it before writing transcript.md itself — never
// copied straight onto transcript.md, so an unsupported file can't wipe
// the record's existing transcript.
export async function importTranscriptFile(id: string, sourcePath: string): Promise<string> {
  return readExternalTextFile(sourcePath, recordDir(id));
}

function basenameOf(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

function extensionOf(path: string): string {
  const base = basenameOf(path);
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
}

function titleFromFileName(path: string): string {
  const base = basenameOf(path).replace(/\.[^./\\]+$/, "");
  const spaced = base.replace(/[_-]+/g, " ").trim();
  return spaced || "Untitled";
}

function slugify(name: string): string {
  return name.replace(/[/:]/g, "-").trim();
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

async function uniqueRecordId(baseId: string): Promise<string> {
  let candidate = baseId;
  let n = 2;
  while (await exists(recordDir(candidate), { baseDir: BASE_DIR }).catch(() => false)) {
    candidate = `${baseId} (${n})`;
    n += 1;
  }
  return candidate;
}

// Creates a new record from an arbitrary source file path (from the
// native file dialog or a window drag-drop). Slugifies "<date> <title>"
// into the folder name — the folder name IS the id — copies the source in
// as hero.<ext>, and seeds meta.json with state: null (unclassified until
// the user picks a real state from the header dropdown).
export async function createRecordFromFile(sourcePath: string): Promise<RecordSummary> {
  await ensureStorageRoot();

  const date = todayIso();
  const title = titleFromFileName(sourcePath);
  const baseId = slugify(`${date} ${title}`);
  const id = await uniqueRecordId(baseId);

  await mkdir(recordDir(id), { baseDir: BASE_DIR, recursive: true });

  const ext = extensionOf(sourcePath);
  const heroFileName = ext ? `hero.${ext}` : "hero";
  await copyFile(sourcePath, `${recordDir(id)}/${heroFileName}`, { toPathBaseDir: BASE_DIR });

  const meta: RecordMetaFields = {
    title,
    date,
    closedDate: null,
    state: null,
    offeredAmount: null,
    offeredCurrency: null,
    description: "",
    reviewed: false,
    openCount: 0,
  };
  await writeRecordFile(metaPath(id), JSON.stringify(meta, null, 2), { baseDir: BASE_DIR });

  return { id, heroFileName, ...meta };
}

// Deletes a record entirely — the whole folder, recursively. Irreversible;
// the caller is responsible for confirming with the user first.
export async function deleteRecord(id: string): Promise<void> {
  await remove(recordDir(id), { baseDir: BASE_DIR, recursive: true });
  await forgetStoredVideo(id);
}

// Left in a record whose video lives only in OneDrive; must match
// WEBLOC_NAME in src-tauri/src/storage/model.rs.
const CLOUD_PLACEHOLDER_NAME = "Video is in OneDrive.webloc";

// Deletes just a record's hero media file, leaving the record (and its
// notes/transcript/meta) intact so a new video can be uploaded in its
// place. A cloud-only video has no local file, only its placeholder.
export async function deleteHeroFile(id: string, heroFileName: string): Promise<void> {
  for (const name of [heroFileName, CLOUD_PLACEHOLDER_NAME]) {
    const path = `${recordDir(id)}/${name}`;
    if (await exists(path, { baseDir: BASE_DIR })) await remove(path, { baseDir: BASE_DIR });
  }
  await forgetStoredVideo(id);
}

// Tells the storage engine to delete the OneDrive copy too. The local
// delete already happened, so a storage failure is reported, not thrown.
async function forgetStoredVideo(id: string): Promise<void> {
  await videoRemoved({ spaceId: getActiveSpace().id, recordId: id }).catch((error) => {
    console.error(`[records] deleteHeroFile/deleteRecord: OneDrive copy of "${id}" not marked for removal`, error);
  });
}

// Copies a video file in as a record's hero file — same cross-filesystem
// copy createRecordFromFile uses, but for an existing record that
// currently has no hero file (after deleteHeroFile, or a record created
// without one).
export async function setHeroFile(id: string, sourcePath: string): Promise<string> {
  const ext = extensionOf(sourcePath);
  const heroFileName = ext ? `hero.${ext}` : "hero";
  await copyFile(sourcePath, `${recordDir(id)}/${heroFileName}`, { toPathBaseDir: BASE_DIR });
  return heroFileName;
}

// A record's hero file's real absolute path — needed by Generate
// Transcript, which shells out to ffprobe/ffmpeg (see
// src-tauri/src/transcribe.rs) and so needs a real filesystem path, unlike
// heroStreamUrl's HTTP URL onto the media server.
export async function heroAbsolutePath(id: string, heroFileName: string): Promise<string> {
  const docDir = await documentDir();
  return join(docDir, STORAGE_DIR_NAME, getActiveSpaceFolder(), "records", id, heroFileName);
}

// Reveals a record's folder in the OS file explorer (Finder on macOS),
// selected inside its parent. Needs the real absolute path — unlike the
// rest of this module, `revealItemInDir` doesn't go through Tauri's fs
// scope/BaseDirectory system.
export async function revealRecordInFinder(id: string): Promise<void> {
  const docDir = await documentDir();
  const absolutePath = await join(docDir, STORAGE_DIR_NAME, getActiveSpaceFolder(), "records", id);
  await revealItemInDir(absolutePath);
}

// Hero videos are served by a tiny local HTTP server (see
// src-tauri/src/media_server.rs) rather than Tauri's `asset://` protocol /
// `convertFileSrc`. That protocol buffers an entire file into memory for
// any request lacking a Range header, which made the longest recordings
// in this library (~1.5GB+) fail to load at all — a real HTTP server
// streams regardless of size. Must stay in sync with media_server.rs's
// PORT constant.
const MEDIA_SERVER_PORT = 47821;

export function heroStreamUrl(id: string, heroFileName: string): string {
  return `http://127.0.0.1:${MEDIA_SERVER_PORT}/${encodeURIComponent(id)}/${encodeURIComponent(heroFileName)}`;
}
