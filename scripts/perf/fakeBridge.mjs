// A stand-in for the Tauri backend, so the real static export of the app can
// run in a plain browser for the review soak (review-soak.mjs). Reads come
// from a real library on disk; writes land in memory only, so the user's
// data is never touched. It also counts what the page asks for: IPC calls by
// command, live event listeners and note writes — the things that could pile
// up while a user seeks and types.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { isAbsolute, join, normalize } from "node:path";

export const FAKE_DOCUMENTS = "/fake/Documents";

const EMPTY_STORAGE = {
  mode: "backup",
  connected: false,
  account: null,
  disconnecting: false,
  online: true,
  signedIn: false,
  signInPending: false,
  revoked: false,
  cloudFull: false,
  uploadBytesLeft: 0,
  pending: { toCloud: 0, toCloudBytes: 0, toMac: 0, toMacBytes: 0, freeBytes: 1e12, enoughRoom: true, shortBytes: 0 },
  videos: [],
};

const realFs = {
  readText: (path) => readFileSync(path, "utf8"),
  list: (path) =>
    readdirSync(path, { withFileTypes: true }).map((d) => ({
      name: d.name,
      isDirectory: d.isDirectory(),
      isFile: d.isFile(),
      isSymlink: d.isSymbolicLink(),
    })),
  exists: (path) => existsSync(path),
};

// `heroRecordId` gets a virtual hero.mp4 so the page shows a player for it
// (the soak serves the actual video from elsewhere).
export function createBridgeHandler({ docRoot, heroRecordId = null, fs = realFs }) {
  const overlay = new Map();
  const stats = { callsByCmd: {}, unknownCmds: {}, liveListens: 0, writes: 0, writeBytes: 0 };
  let nextListenId = 1;

  const toDisk = (path) => {
    const relative = path.startsWith(FAKE_DOCUMENTS) ? path.slice(FAKE_DOCUMENTS.length + 1) : path;
    if (isAbsolute(relative)) throw new Error(`fake bridge: path outside Documents: ${path}`);
    return normalize(join(docRoot, relative));
  };

  const listDir = (path) => {
    const disk = toDisk(path);
    const entries = fs.list(disk);
    const isHeroDir = heroRecordId && disk === toDisk(join("Master's Wheel", "Closer", "records", heroRecordId));
    return isHeroDir ? [...entries, { name: "hero.mp4", isDirectory: false, isFile: true, isSymlink: false }] : entries;
  };

  const readText = (path) => {
    const disk = toDisk(path);
    return { __text: overlay.has(disk) ? overlay.get(disk) : fs.readText(disk) };
  };

  const writeText = (args, options) => {
    const path = decodeURIComponent(options?.headers?.path ?? "");
    const text = args?.text ?? "";
    overlay.set(toDisk(path), text);
    stats.writes += 1;
    stats.writeBytes += text.length;
    return null;
  };

  const commands = {
    "plugin:fs|read_text_file": (args) => readText(args.path),
    "plugin:fs|read_dir": (args) => listDir(args.path),
    "plugin:fs|exists": (args) => overlay.has(toDisk(args.path)) || fs.exists(toDisk(args.path)),
    "plugin:fs|mkdir": () => null,
    "plugin:fs|write_text_file": writeText,
    "plugin:path|resolve_directory": () => FAKE_DOCUMENTS,
    "plugin:path|join": (args) => join(...args.paths),
    "plugin:event|listen": () => {
      stats.liveListens += 1;
      return nextListenId++;
    },
    "plugin:event|unlisten": () => {
      stats.liveListens -= 1;
      return null;
    },
    storage_overview: () => EMPTY_STORAGE,
  };

  function handle(cmd, args, options) {
    stats.callsByCmd[cmd] = (stats.callsByCmd[cmd] ?? 0) + 1;
    const command = commands[cmd];
    if (command) return command(args ?? {}, options);
    stats.unknownCmds[cmd] = (stats.unknownCmds[cmd] ?? 0) + 1;
    return null; // app-only commands (share_status, debug_log, …) answer nothing here
  }

  return { handle, stats };
}
