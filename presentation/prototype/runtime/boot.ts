// Runs before the mock and the app: seeds the in-memory file system from
// the DUMMY DATA block and fills small browser gaps on file://.
import { buildSeed } from "./seed";

/* eslint-disable @typescript-eslint/no-explicit-any */
const w = window as any;
w.__VFS_SEED__ = buildSeed(w.PROTOTYPE_DATA ?? {});

if (typeof crypto !== "undefined" && !crypto.randomUUID) {
  (crypto as any).randomUUID = () =>
    "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
      (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16),
    );
}
