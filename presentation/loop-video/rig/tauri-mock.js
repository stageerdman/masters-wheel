// Browser-side stand-in for the Tauri bridge, injected by capture.mjs
// before any app code runs. The real Next.js UI renders unchanged; only
// the native calls are answered here, from an in-memory file system
// seeded with the fixture data (window.__VFS_SEED__, set just before).
(() => {
  const HOME = "/Users/demo/Documents";
  const files = new Map(); // path -> string
  const dirs = new Set([""]);
  const log = (window.__MOCK_LOG__ = []);
  const listeners = {}; // event name -> [{ id, handler }]

  function norm(p) {
    let s = String(p || "");
    if (s.startsWith(HOME + "/")) s = s.slice(HOME.length + 1);
    else if (s === HOME) s = "";
    return s.replace(/^\/+/, "").replace(/\/+$/, "");
  }
  function addDirs(p) {
    const parts = p.split("/");
    for (let i = 0; i < parts.length; i++) dirs.add(parts.slice(0, i).join("/"));
  }
  function put(p, text) {
    p = norm(p);
    addDirs(p);
    files.set(p, text);
  }
  const seed = window.__VFS_SEED__ || {};
  for (const [p, text] of Object.entries(seed)) put(p, text);

  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const notFound = (p) => Promise.reject(`No such file or directory (os error 2): ${p}`);

  function readDir(p) {
    p = norm(p);
    if (!dirs.has(p)) return null;
    const prefix = p ? p + "/" : "";
    const out = new Map();
    for (const f of files.keys()) {
      if (!f.startsWith(prefix)) continue;
      const rest = f.slice(prefix.length);
      const name = rest.split("/")[0];
      out.set(name, rest.includes("/") ? "dir" : "file");
    }
    for (const d of dirs) {
      if (!d.startsWith(prefix) || d === p) continue;
      const rest = d.slice(prefix.length);
      if (rest && !rest.includes("/")) out.set(rest, "dir");
    }
    return [...out].map(([name, kind]) => ({
      name,
      isDirectory: kind === "dir",
      isFile: kind === "file",
      isSymlink: false,
    }));
  }

  function bodyText(args) {
    if (args instanceof Uint8Array) return dec.decode(args);
    if (args instanceof ArrayBuffer) return dec.decode(new Uint8Array(args));
    if (Array.isArray(args)) return dec.decode(Uint8Array.from(args));
    return String(args);
  }

  const handlers = {
    "plugin:fs|exists": ({ path }) => {
      const p = norm(path);
      return files.has(p) || dirs.has(p);
    },
    "plugin:fs|mkdir": ({ path }) => {
      const p = norm(path);
      addDirs(p + "/x");
      return null;
    },
    "plugin:fs|read_dir": ({ path }) => readDir(path) ?? notFound(path),
    "plugin:fs|read_text_file": ({ path }) => {
      const p = norm(path);
      return files.has(p) ? enc.encode(files.get(p)) : notFound(path);
    },
    "plugin:fs|read_file": ({ path }) => {
      const p = norm(path);
      return files.has(p) ? enc.encode(files.get(p)) : notFound(path);
    },
    "plugin:fs|write_text_file": (args, opts) => {
      put(decodeURIComponent(opts.headers.path), bodyText(args));
      return null;
    },
    "plugin:fs|write_file": (args, opts) => {
      put(decodeURIComponent(opts.headers.path), bodyText(args));
      return null;
    },
    "plugin:fs|copy_file": ({ fromPath, toPath }) => {
      put(toPath, files.get(norm(fromPath)) ?? "");
      return null;
    },
    "plugin:fs|remove": ({ path }) => {
      const p = norm(path);
      for (const f of [...files.keys()]) if (f === p || f.startsWith(p + "/")) files.delete(f);
      for (const d of [...dirs]) if (d === p || d.startsWith(p + "/")) dirs.delete(d);
      return null;
    },
    "plugin:fs|rename": ({ oldPath, newPath }) => {
      const a = norm(oldPath);
      const b = norm(newPath);
      for (const [f, t] of [...files]) {
        if (f === a || f.startsWith(a + "/")) {
          files.delete(f);
          put(b + f.slice(a.length), t);
        }
      }
      return null;
    },
    "plugin:fs|stat": ({ path }) => {
      const p = norm(path);
      if (!files.has(p) && !dirs.has(p)) return notFound(path);
      const isFile = files.has(p);
      return {
        isFile,
        isDirectory: !isFile,
        isSymlink: false,
        size: isFile ? files.get(p).length : 0,
        mtime: Date.now(),
        atime: Date.now(),
        birthtime: Date.now(),
        readonly: false,
      };
    },
    "plugin:fs|size": ({ path }) => (files.get(norm(path)) || "").length,
    "plugin:fs|watch": () => 1,
    "plugin:fs|unwatch": () => null,
    "plugin:path|resolve_directory": () => HOME,
    "plugin:path|join": ({ paths }) => paths.join("/").replace(/\/+/g, "/"),
    "plugin:path|normalize": ({ path }) => path,
    "plugin:path|basename": ({ path }) => String(path).split("/").pop(),
    "plugin:path|dirname": ({ path }) => String(path).split("/").slice(0, -1).join("/"),
    "plugin:path|extname": ({ path }) => String(path).split(".").pop(),
    "plugin:path|resolve": ({ paths }) => paths.join("/"),
    "plugin:event|listen": ({ event, handler }) => {
      const id = Math.floor(Math.random() * 1e9);
      (listeners[event] ||= []).push({ id, handler });
      return id;
    },
    "plugin:event|unlisten": () => null,
    "plugin:event|emit": () => null,
    "plugin:webview|get_all_webviews": () => [{ windowLabel: "main", label: "main" }],
    "plugin:window|get_all_windows": () => ["main"],
    storage_overview: () => Promise.reject("storage overview not available in capture"),
    migrate_legacy_data_to_default_space: () => null,
    switch_space_media_root: () => null,
  };

  // Shots override or add commands at runtime (e.g. a canned AI reply).
  window.__MOCK_HANDLERS__ = handlers;
  window.__VFS__ = { files, dirs, put };
  // Shots fire app events (e.g. transcription progress) with __EMIT__.
  window.__EMIT__ = (event, payload) => {
    for (const l of listeners[event] || []) {
      window.__TAURI_INTERNALS__.runCallback(l.handler, { event, id: l.id, payload });
    }
  };

  let cbId = 1;
  const callbacks = new Map();
  window.__TAURI_INTERNALS__ = {
    metadata: {
      currentWindow: { label: "main" },
      currentWebview: { windowLabel: "main", label: "main" },
    },
    plugins: { path: { sep: "/", delimiter: ":" } },
    callbacks,
    transformCallback(cb, once) {
      const id = cbId++;
      callbacks.set(id, (data) => {
        if (once) callbacks.delete(id);
        return cb && cb(data);
      });
      return id;
    },
    unregisterCallback(id) {
      callbacks.delete(id);
    },
    runCallback(id, data) {
      const cb = callbacks.get(id);
      if (cb) cb(data);
    },
    convertFileSrc(p) {
      return "http://asset.localhost/" + encodeURIComponent(p);
    },
    async invoke(cmd, args, opts) {
      const h = handlers[cmd];
      if (!h) {
        log.push(cmd);
        return null;
      }
      return h(args ?? {}, opts ?? {});
    },
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
  window.isTauri = true;
})();
