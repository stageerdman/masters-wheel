// Guards the wall's one promise: every quote was really said. Case,
// punctuation, spacing and transcript [mm:ss] tokens don't count; a "…"
// trim splits the quote into fragments that must all appear, in order.

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function stripTimestampTokens(transcript: string): string {
  return transcript.replace(/\[[^\]\n]*\]/g, " ");
}

export function quoteIsVerbatim(quote: string, transcriptRaw: string): boolean {
  // Padded with spaces so a fragment only matches whole words.
  const haystack = ` ${normalizeText(stripTimestampTokens(transcriptRaw))} `;
  const fragments = quote
    .split(/…|\.\.\./)
    .map(normalizeText)
    .filter(Boolean);
  if (fragments.length === 0) return false;

  let from = 0;
  for (const fragment of fragments) {
    const at = haystack.indexOf(` ${fragment} `, from);
    if (at === -1) return false;
    from = at + fragment.length + 1;
  }
  return true;
}
