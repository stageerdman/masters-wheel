// The clip window rule (SPEC §4 normalizeClip): whatever the model says,
// a placed win always gets a window that contains its quote and lasts
// CLIP_MIN_SEC..CLIP_MAX_SEC, in whole seconds. Rules apply in order.

import { CLIP_MAX_SEC, CLIP_MIN_SEC } from "./index.ts";

export type ClipWindow = { clipStartSec: number | null; clipEndSec: number | null };

const FALLBACK_BEFORE_SEC = 5;
const FALLBACK_AFTER_SEC = 25;

export function normalizeClip(t: number | null, start: number | null, end: number | null): ClipWindow {
  if (t === null) return { clipStartSec: null, clipEndSec: null };
  const quoteAt = Math.max(0, Math.floor(t));
  let from = start === null ? null : Math.max(0, Math.floor(start));
  let to = end === null ? null : Math.ceil(end);

  if (from === null || to === null || to <= from || to <= quoteAt) {
    from = Math.max(0, quoteAt - FALLBACK_BEFORE_SEC);
    to = quoteAt + FALLBACK_AFTER_SEC;
  }
  if (from > quoteAt) from = quoteAt;
  if (to - from > CLIP_MAX_SEC) {
    to = from + CLIP_MAX_SEC;
    if (to <= quoteAt) {
      from = Math.max(0, quoteAt - FALLBACK_BEFORE_SEC);
      to = from + CLIP_MAX_SEC;
    }
  }
  if (to - from < CLIP_MIN_SEC) to = from + CLIP_MIN_SEC;
  return { clipStartSec: from, clipEndSec: to };
}
