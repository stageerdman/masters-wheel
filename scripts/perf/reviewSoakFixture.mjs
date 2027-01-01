// What the Performance Review soak (review-soak.mjs) plays: a real record
// from the user's library and a real video, read in place, never written.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const DOCS = join(homedir(), "Documents");
export const RECORD_ID = "2026-12-22 Impromptu Google Meet Meeting";
export const RECORD_TITLE = "Jakub Tysler - Roleplay";
// The media server serves MEDIA_ROOT; the player asks for VIDEO_PATH in it.
export const MEDIA_ROOT = join(homedir(), "Downloads", "Down");
export const VIDEO_PATH = "video/Alina - Roleplay 2.mp4";
const RECORD_DIR = join(DOCS, "Master's Wheel", "Closer", "records", RECORD_ID);

// Everything the soak needs that isn't in git, as plain reasons; [] = ready.
export function missingFixtures(outDir) {
  return [
    [join(outDir, "index.html"), `no static export in ${outDir}/ (run npx next build)`],
    [RECORD_DIR, `record "${RECORD_TITLE}" not found`],
    [join(MEDIA_ROOT, VIDEO_PATH), `video "${VIDEO_PATH}" not found in ${MEDIA_ROOT}`],
  ]
    .filter(([path]) => !existsSync(path))
    .map(([, reason]) => reason);
}
