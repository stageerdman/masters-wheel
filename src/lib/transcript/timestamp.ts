// Timestamp text <-> seconds. Its own module so every format parser (and
// node-tested modules elsewhere) can import it with a relative path,
// without importing the parser registry in formats.ts.

// `m:ss`, `mm:ss` or `h:mm:ss` (also a bare number of seconds) -> seconds.
export function parseTimestampToSeconds(raw: string): number | null {
  const parts = raw.trim().split(":");
  if (parts.length === 0 || parts.length > 3) return null;
  const numbers = parts.map((part) => Number(part));
  if (numbers.some((value) => Number.isNaN(value))) return null;
  let seconds = 0;
  for (const value of numbers) {
    seconds = seconds * 60 + value;
  }
  return seconds;
}

// Canonical mm:ss (or h:mm:ss past the one-hour mark) display — the
// "standardized version" every transcript gets rewritten to on import,
// regardless of how its source tool formatted timestamps.
export function formatTimestamp(totalSeconds: number): string {
  const whole = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}
