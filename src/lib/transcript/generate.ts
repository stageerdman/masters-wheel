// Generate Transcript: detect a source file's audio tracks, transcribe
// whichever the user kept via ElevenLabs cloud Speech-to-Text (the Rust
// side of this — src-tauri/src/transcribe.rs — shells out to
// ffprobe/ffmpeg/curl). Turning the words into speaker-labeled dialogue is
// ./dialogue.ts, re-exported here so callers keep one import.

import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { DiarizedWord, TrackTranscript } from "./dialogue";

export type { DialogueEntry, DiarizedWord } from "./dialogue";
export { tracksToDialogueEntries, voiceWordsToDialogueEntries } from "./dialogue";

export type DetectedTrack = { index: number; title: string | null };

export async function detectAudioTracks(sourcePath: string): Promise<DetectedTrack[]> {
  return invoke<DetectedTrack[]>("probe_audio_tracks", { sourcePath });
}

export type TrackSelection = { index: number; name: string };

// Thrown by transcribeTracks when the job was stopped via
// cancelGenerateTranscript — distinct from a real failure so the caller can
// treat it as a quiet no-op rather than an error to show.
export const GENERATE_CANCELLED = "__cancelled__";

export async function transcribeTracks(
  jobId: string,
  sourcePath: string,
  tracks: TrackSelection[]
): Promise<TrackTranscript[]> {
  return invoke<TrackTranscript[]>("generate_transcript", { jobId, sourcePath, tracks });
}

export async function cancelGenerateTranscript(jobId: string): Promise<void> {
  await invoke("cancel_generate_transcript", { jobId });
}

// Voice Training's own entry point (src-tauri/src/transcribe.rs's
// generate_voice_transcript): one clip, one audio stream, no track-
// detection/picker step. `diarize` is the discipline's "with voice
// recognition" option — off transcribes the clip as a single speaker, on
// asks ElevenLabs to annotate each word with which detected voice spoke it.
export async function transcribeVoiceClip(
  jobId: string,
  sourcePath: string,
  clipName: string,
  diarize: boolean
): Promise<DiarizedWord[]> {
  return invoke<DiarizedWord[]>("generate_voice_transcript", { jobId, sourcePath, clipName, diarize });
}

// A Voice Training clip's own generation state — same job-tracking shape as
// Performance Review's TranscriptGenerationState below, minus the track
// bookkeeping that pipeline needs (a clip is always exactly one audio
// stream) and plus `diarize`, so a retry after an error reuses the same
// voice-recognition choice the user originally made.
// "uploading" carries a live percentage (curl's progress meter, see
// src-tauri/src/transcribe.rs); "processing" = the whole file is sent and
// we're only waiting on ElevenLabs.
// "downloading" = bringing a cloud-only video home from OneDrive first
// (Performance Review only), with a live percentage.
export type GenerateStage = "downloading" | "extracting" | "uploading" | "processing";

// Shared by every running-job state below: `startedAt` (ms since epoch,
// set when the job starts and kept across progress updates) drives the
// elapsed-time counter, so a long call never looks frozen.
type RunningProgress = { stage: GenerateStage; percent: number | null; startedAt: number };

export type VoiceTranscriptGenerationState =
  | ({ status: "running"; jobId: string } & RunningProgress)
  | { status: "error"; message: string; clipName: string; diarize: boolean };

export type GenerateTranscriptProgress = {
  jobId: string;
  stage: GenerateStage;
  percent: number | null;
  trackIndex: number;
  trackCount: number;
  trackName: string;
};

// Subscribes to progress for every in-flight job (the Rust side emits one
// global event); the caller filters by `jobId` itself since a listener is
// cheap and simpler than a per-job channel. Returns the unlisten function.
export async function onGenerateTranscriptProgress(
  callback: (progress: GenerateTranscriptProgress) => void
): Promise<() => void> {
  return listen<GenerateTranscriptProgress>("generate-transcript-progress", (event) => callback(event.payload));
}

// A record's live Generate Transcript state, as tracked by
// PerformanceReview.script.ts's per-record `generationByRecord` and
// rendered by Transcript/children/TranscriptGenerating in place of the
// usual upload/generate prompt. "downloading" comes before the track
// picker (it needs the file); an error there has no selections yet, so
// "Try again" starts over from the download.
export type TranscriptGenerationState =
  | ({ status: "running"; jobId: string; trackIndex: number; trackCount: number; trackName: string } & RunningProgress)
  | { status: "downloading"; percent: number | null; startedAt: number }
  | { status: "error"; message: string; sourcePath: string; selections: TrackSelection[] | null };

