"use client";

import { installPerfTracker } from "./install";

// Counts renders of the calling component when performance tracking is on
// (see install.ts); a no-op otherwise. Installing here, on first render,
// means pages that use it get tracked without any extra wiring.
export function useRenderCount(name: string): void {
  installPerfTracker()?.recordRender(name);
}
