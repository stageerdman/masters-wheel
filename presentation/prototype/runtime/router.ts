// A tiny hash router standing in for Next's App Router: on file:// the
// route lives in the hash (#/performance-review), so reload and the
// browser's Back button both work without a server.
import { useSyncExternalStore } from "react";

export function currentPath(): string {
  const raw = window.location.hash.replace(/^#/, "").split("?")[0];
  return raw || "/";
}

export function navigate(href: string): void {
  const target = href.startsWith("#") ? href : `#${href}`;
  if (window.location.hash === target) return;
  window.location.hash = target;
  window.scrollTo(0, 0);
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function usePath(): string {
  return useSyncExternalStore(subscribe, currentPath, () => "/");
}
