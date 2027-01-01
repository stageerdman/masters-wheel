// Browser-side half of the fake Tauri backend for the review soak. Runs in
// the page before the app (page.addInitScript) and must be self-contained:
// Playwright serialises the function's source, so no imports or closures.
// It forwards every IPC call to the Node-side fakeBridge through the
// exposed `__mwBridge`, points the app's media-server URLs at the soak's own
// media server, and measures keystroke -> next frame latency.
export function installFakeTauri({ videoUrl, appMediaPrefix, splitState }) {
  localStorage.setItem("performance-review-detail-split", JSON.stringify(splitState));

  const callbacks = new Map();
  let nextCallbackId = 1;
  window.__mwCallbacks = callbacks;

  globalThis.isTauri = true;
  window.__TAURI_INTERNALS__ = {
    async invoke(cmd, args, options) {
      // Binary payloads (write_text_file) can't cross the Playwright bridge.
      const payload = args instanceof Uint8Array ? { text: new TextDecoder().decode(args) } : args;
      const result = await window.__mwBridge(cmd, payload, options);
      return result && result.__text !== undefined ? new TextEncoder().encode(result.__text).buffer : result;
    },
    transformCallback(callback, once) {
      const id = nextCallbackId++;
      callbacks.set(id, { callback, once });
      return id;
    },
    unregisterCallback(id) {
      callbacks.delete(id);
    },
    convertFileSrc: (path) => path,
    metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };

  const redirect = (value) => {
    if (typeof value !== "string" || !value.startsWith(appMediaPrefix)) return value;
    const hash = value.indexOf("#");
    return videoUrl + (hash >= 0 ? value.slice(hash) : "");
  };
  const setAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    return setAttribute.call(this, name, name === "src" ? redirect(value) : value);
  };
  const srcProp = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
  Object.defineProperty(HTMLMediaElement.prototype, "src", {
    ...srcProp,
    set(value) {
      srcProp.set.call(this, redirect(value));
    },
  });

  // Keydown -> the frame after it has painted: what a typist feels.
  window.__mwKeyLatency = [];
  document.addEventListener(
    "keydown",
    () => {
      const start = performance.now();
      requestAnimationFrame(() => setTimeout(() => window.__mwKeyLatency.push(performance.now() - start), 0));
    },
    true
  );
}
