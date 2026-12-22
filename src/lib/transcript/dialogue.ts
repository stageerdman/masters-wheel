// Pure word-stream -> dialogue logic for Generate Transcript: per-track
// words in, pause-based, speaker-labeled dialogue blocks out. Same rules as
// ~/dev/transcriber's src/dialogue.py. Kept apart from ./generate.ts (the
// Tauri calls) so it can be tested without the app.

// `speakerId` is set when ElevenLabs diarized the audio (a single mixed
// track, or Voice Training's "with voice recognition") — see
// src-tauri/src/transcribe.rs's track_needs_diarization.
export type Word = { start: number; end: number; text: string; leadSpace: boolean; speakerId?: string | null };

export type DiarizedWord = Word & { speakerId: string | null };

export type TrackTranscript = { index: number; name: string; words: Word[] };

export type DialogueEntry = { speaker: string; seconds: number; text: string };

type Block = { speaker: string; start: number; end: number; text: string; interrupting: boolean; words: Word[] };

function joinWords(words: Word[]): string {
  let out = "";
  words.forEach((word, index) => {
    if (index > 0 && word.leadSpace) out += " ";
    out += word.text;
  });
  return out.trim();
}

// ElevenLabs returns one flat per-word stream per track, not sentences —
// group it into segments on a pause or right after sentence-ending
// punctuation, same gap/rule as transcriber's `_coalesce_elevenlabs_words`.
const SEGMENT_GAP_SECONDS = 0.6;

function coalesceIntoSegments(speaker: string, words: Word[]): Block[] {
  const segments: Block[] = [];
  let current: Word[] = [];
  for (const word of words) {
    const last = current[current.length - 1];
    if (
      last &&
      (word.start - last.end > SEGMENT_GAP_SECONDS || /[.!?]$/.test(last.text.trimEnd()))
    ) {
      segments.push(buildSegment(speaker, current));
      current = [];
    }
    current.push(word);
  }
  if (current.length) segments.push(buildSegment(speaker, current));
  return segments;
}

function buildSegment(speaker: string, words: Word[]): Block {
  return {
    speaker,
    start: words[0].start,
    end: words[words.length - 1].end,
    text: joinWords(words),
    interrupting: false,
    words,
  };
}

// Merges every track's segments into chronological dialogue blocks, same
// rule as transcriber's `merge_segments_into_blocks`: with 2+ speakers
// present, same-speaker segments always merge into the current block
// (a real turn, however long); with only one speaker, segments merge only
// when the gap between them is short (plain pause-based paragraphs). A
// block that starts before the previous one ended is flagged as an
// interruption.
const PAUSE_SECONDS = 0.8;

function mergeSegmentsIntoBlocks(segments: Block[]): Block[] {
  const ordered = segments.filter((segment) => segment.text.trim()).sort((a, b) => a.start - b.start);
  const multiSpeaker = new Set(ordered.map((segment) => segment.speaker)).size > 1;

  const blocks: Block[] = [];
  for (const segment of ordered) {
    const last = blocks[blocks.length - 1];
    if (last) {
      const gap = segment.start - last.end;
      const sameSpeaker = segment.speaker === last.speaker;
      if (sameSpeaker && (multiSpeaker || gap <= PAUSE_SECONDS)) {
        last.words.push(...segment.words);
        last.text = joinWords(last.words);
        last.end = Math.max(last.end, segment.end);
        continue;
      }
    }
    blocks.push({ ...segment, words: [...segment.words] });
  }

  blocks.forEach((block, index) => {
    block.interrupting = index > 0 && block.start < blocks[index - 1].end;
  });

  return blocks;
}

function diarizedSpeakerLabel(speakerId: string, order: string[]): string {
  const match = /speaker_(\d+)/.exec(speakerId);
  const number = match ? Number(match[1]) + 1 : order.indexOf(speakerId) + 1;
  return `Speaker ${number}`;
}

// Groups a diarized word stream into one "virtual track" per detected voice,
// in order of first appearance — "which voice" standing in for "which audio
// track" as the speaker signal. A word ElevenLabs left unlabeled stays with
// the voice before it rather than inventing a speaker of its own.
export function splitBySpeaker(words: Word[]): TrackTranscript[] {
  const order: string[] = [];
  const bySpeaker = new Map<string, Word[]>();
  let previous = "unknown";
  for (const word of words) {
    const key = word.speakerId ?? previous;
    previous = key;
    if (!bySpeaker.has(key)) {
      order.push(key);
      bySpeaker.set(key, []);
    }
    bySpeaker.get(key)!.push(word);
  }
  return order.map((key, index) => ({ index, name: diarizedSpeakerLabel(key, order), words: bySpeaker.get(key)! }));
}

// A track that holds more than one detected voice (a mixed recording) is
// split per voice; a one-voice track keeps the name the user gave it.
function expandMixedTrack(track: TrackTranscript): TrackTranscript[] {
  const voices = new Set(track.words.map((word) => word.speakerId).filter(Boolean));
  return voices.size > 1 ? splitBySpeaker(track.words) : [track];
}

// The one entry point Performance Review uses: per-track words in,
// chronological speaker-labeled entries out — ready to drop straight into
// a ParsedTranscript (see ./index.ts's serializeTranscript).
export function tracksToDialogueEntries(tracks: TrackTranscript[]): DialogueEntry[] {
  const segments = tracks.flatMap(expandMixedTrack).flatMap((track) => coalesceIntoSegments(track.name, track.words));
  const blocks = mergeSegmentsIntoBlocks(segments);
  return blocks.map((block) => ({ speaker: block.speaker, seconds: block.start, text: block.text }));
}

// Voice Training's entry point: without voice recognition, the clip's one
// flat word stream is just one speaker; with it, every detected voice gets
// its own "Speaker N" label, even when only one voice was heard.
export function voiceWordsToDialogueEntries(words: DiarizedWord[], diarize: boolean): DialogueEntry[] {
  if (!diarize) return tracksToDialogueEntries([{ index: 0, name: "Speaker", words }]);
  return tracksToDialogueEntries(splitBySpeaker(words));
}
