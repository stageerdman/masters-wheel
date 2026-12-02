// Runs before the mock and the app: seeds the in-memory file system from
// the DUMMY DATA block and fills small browser gaps on file://.
import { buildSeed } from "./seed";

/* eslint-disable @typescript-eslint/no-explicit-any */
const w = window as any;
w.__VFS_SEED__ = buildSeed(w.PROTOTYPE_DATA ?? {});

// First visit: a call opens on its Scorecard (the categories), the view the
// prototype is mostly shown for. The viewer's own choice is kept after that.
try {
  const KEY = "performance-review-detail-split";
  if (!localStorage.getItem(KEY)) {
    localStorage.setItem(KEY, JSON.stringify({ linePx: null, bottomKind: null, activeTop: "scorecard" }));
  }
} catch {
  /* storage blocked (some file:// setups): the app falls back to its default */
}

if (typeof crypto !== "undefined" && !crypto.randomUUID) {
  (crypto as any).randomUUID = () =>
    "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
      (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16),
    );
}
