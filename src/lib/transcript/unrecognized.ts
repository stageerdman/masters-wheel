// Why no parser recognized a transcript, in words the user can act on —
// the one message every upload entry point shows when import fails.

export function explainUnrecognizedTranscript(raw: string): string {
  if (raw.includes("\u0000") || raw.includes("�")) {
    return "This file isn't plain UTF-8 text (it may be UTF-16 or a binary file). Save it as UTF-8 text and try again.";
  }
  if (!raw.trim()) return "This file is empty.";
  return "No timestamped speaker lines found. Each line should start with a time and a name, like “[0:27] Martin: Hello” or “0:27 - Martin”.";
}
