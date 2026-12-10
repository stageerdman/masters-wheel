// Tauri command wrappers for sharing (src-tauri/src/sharing). The words the
// Share control shows live in ./shareText.ts.

import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { ShareStatus } from "./shareText";

export type { ShareStatus } from "./shareText";

type RecordRef = { spaceId: string; recordId: string };

export function shareStatus(ref: RecordRef): Promise<ShareStatus> {
  return invoke("share_status", ref);
}

export function shareStart(ref: RecordRef): Promise<ShareStatus> {
  return invoke("share_start", ref);
}

// `quiet`: Cancel before the link exists.
export function shareStop(ref: RecordRef, quiet: boolean): Promise<ShareStatus> {
  return invoke("share_stop", { ...ref, quiet });
}

export function onSharingChanged(handler: () => void): Promise<UnlistenFn> {
  return listen("sharing://changed", handler);
}

// A record file was written; shared pages re-check theirs. Never fails a write.
export function touchShares(): void {
  invoke("share_touch").catch((error) => console.error("[sharing] touchShares", error));
}
