"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { hasChanged, type ShareSnapshot } from "@/lib/sharing/snapshot";

const REFRESH_MS = 60_000;

export type PageState =
  | { kind: "loading" }
  | { kind: "notShared" }
  | { kind: "unreachable" }
  | { kind: "ready"; snapshot: ShareSnapshot };

function pageIdFromPath(): string {
  const match = /^\/page\/([^/]+)/.exec(window.location.pathname);
  return match ? decodeURIComponent(match[1]) : "";
}

// Loads the snapshot, then refreshes on tab focus and every 60 s (P1–P10):
// a 404 switches to "not shared" at once; a failed refresh changes nothing;
// the same publishedAt never re-renders, so the player never remounts.
export function usePageSnapshot() {
  const [pageId, setPageId] = useState("");
  const [state, setState] = useState<PageState>({ kind: "loading" });
  const shown = useRef<ShareSnapshot | null>(null);

  const load = useCallback(async (id: string) => {
    let response: Response;
    try {
      response = await fetch(`/api/pages/${encodeURIComponent(id)}`, { cache: "no-store" });
    } catch {
      if (!shown.current) setState({ kind: "unreachable" });
      return;
    }
    if (response.status === 404) {
      shown.current = null;
      setState({ kind: "notShared" });
      return;
    }
    if (!response.ok) {
      if (!shown.current) setState({ kind: "unreachable" });
      return;
    }
    const snapshot = (await response.json()) as ShareSnapshot;
    if (hasChanged(shown.current, snapshot)) {
      shown.current = snapshot;
      setState({ kind: "ready", snapshot });
    }
  }, []);

  useEffect(() => {
    const id = pageIdFromPath();
    setPageId(id);
    if (!id) {
      setState({ kind: "notShared" });
      return;
    }
    void load(id);
    const refresh = () => {
      if (document.visibilityState === "visible") void load(id);
    };
    const timer = setInterval(refresh, REFRESH_MS);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [load]);

  const retry = useCallback(() => {
    setState({ kind: "loading" });
    void load(pageId);
  }, [load, pageId]);

  return { pageId, state, retry };
}
