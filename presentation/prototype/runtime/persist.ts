// SPEC §0.5: nothing replays on reload. What the app writes to the mock
// file system (a generated scorecard, wins, a drill's turns) is kept in
// localStorage as a diff against the seed, and laid back over the seed on
// the next visit. A changed DUMMY DATA block (new seed) starts clean.
// Runs right after the Tauri mock, before the app.
/* eslint-disable @typescript-eslint/no-explicit-any */
const w = window as any;
const KEY = "mw-proto-vfs";
const seed: Record<string, string> = w.__VFS_SEED__ ?? {};
const vfs = w.__VFS__;
const handlers = w.__MOCK_HANDLERS__;

function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return String(h >>> 0);
}

const version = hash(JSON.stringify(seed));
const skip = (p: string) => p.endsWith("/hero.mp4");

function save() {
  const writes: Record<string, string> = {};
  for (const [p, text] of vfs.files as Map<string, string>) {
    if (!skip(p) && seed[p] !== text) writes[p] = text;
  }
  const removed = Object.keys(seed).filter((p) => !skip(p) && !vfs.files.has(p));
  try {
    localStorage.setItem(KEY, JSON.stringify({ version, writes, removed }));
  } catch {
    /* storage blocked or full: changes last this visit only */
  }
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!saved || saved.version !== version) return;
    for (const p of saved.removed ?? []) vfs.files.delete(p);
    for (const [p, text] of Object.entries(saved.writes ?? {})) vfs.put(p, text);
  } catch {
    /* unreadable: start from the seed */
  }
}

if (vfs && handlers) {
  restore();
  let timer: ReturnType<typeof setTimeout> | null = null;
  for (const cmd of ["plugin:fs|write_text_file", "plugin:fs|write_file", "plugin:fs|remove", "plugin:fs|rename", "plugin:fs|copy_file"]) {
    const real = handlers[cmd];
    if (!real) continue;
    handlers[cmd] = (args: any, opts: any) => {
      const out = real(args, opts);
      if (timer) clearTimeout(timer);
      timer = setTimeout(save, 150);
      return out;
    };
  }
}

export function savePrototypeFiles() {
  save();
}
