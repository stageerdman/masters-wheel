"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { onSharingChanged, shareStart, shareStatus, shareStop, type ShareStatus } from "@/lib/sharing";
import type { ShareUi } from "@/lib/sharing/shareText";

const MOMENT_MS = 2000;
const STOPPED_MS = 4000;
const IDLE: ShareUi = { confirming: false, justCopied: false, justStopped: false, copyFailed: false };

// The Share control's state: the engine's status (re-read on every
// "sharing://changed") plus the popover's short-lived moments.
export function useShare(spaceId: string, recordId: string, open: boolean) {
  const [status, setStatus] = useState<ShareStatus | null>(null);
  const [ui, setUi] = useState<ShareUi>(IDLE);
  const wantsCopy = useRef(false);
  const ref = { spaceId, recordId };

  const refresh = useCallback(() => {
    shareStatus({ spaceId, recordId })
      .then(setStatus)
      .catch((error) => console.error(`[ShareControl] status ${recordId}`, error));
  }, [spaceId, recordId]);

  useEffect(() => {
    refresh();
    const unlisten = onSharingChanged(refresh);
    return () => void unlisten.then((stop) => stop());
  }, [refresh]);

  const moment = useCallback((patch: Partial<ShareUi>, ms: number) => {
    setUi((current) => ({ ...current, ...patch }));
    setTimeout(() => setUi(IDLE), ms);
  }, []);

  const copy = useCallback(
    (url: string) => {
      writeText(url)
        .then(() => moment({ justCopied: true, copyFailed: false }, MOMENT_MS))
        .catch((error) => {
          console.error("[ShareControl] copy", error);
          moment({ copyFailed: true }, MOMENT_MS);
        });
    },
    [moment],
  );

  // Auto-copy only while the popover is open, and only once really live.
  useEffect(() => {
    if (status?.state === "live" && status.url && wantsCopy.current && open) copy(status.url);
    if (status?.state === "live" || status?.state === "failed" || !open) wantsCopy.current = false;
  }, [status, open, copy]);

  async function act(action: "start" | "copy" | "stop" | "cancel" | "confirm" | "back") {
    const run = async () => {
      if (action === "start") {
        wantsCopy.current = true;
        return shareStart(ref);
      }
      if (action === "copy" && status?.url) copy(status.url);
      if (action === "confirm") setUi({ ...IDLE, confirming: true });
      if (action === "back") setUi(IDLE);
      if (action === "cancel") return shareStop(ref, true);
      if (action === "stop") {
        const next = await shareStop(ref, false);
        moment({ justStopped: true }, STOPPED_MS);
        return next;
      }
      return null;
    };
    try {
      const next = await run();
      if (next) setStatus(next);
    } catch (error) {
      console.error(`[ShareControl] ${action} ${recordId}`, error);
    }
  }

  return { status, ui, act };
}
