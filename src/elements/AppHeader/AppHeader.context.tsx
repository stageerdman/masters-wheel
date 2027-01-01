"use client";

// Not part of the Name.tsx/styles/position/script convention — a small
// cross-cutting module, like PerformanceReview.data.ts. AppHeader lives in
// layout.tsx, above every page, so a page that wants a dynamic-island button
// set pushes it here via useHeaderActions rather than AppHeader reaching
// down into page state.
//
// Two contexts on purpose: pages only *set* header pieces, AppHeader only
// *reads* them. If pages subscribed to the values too, every setAccessory /
// setIsland call would re-render the page that made it — which is how
// Performance Review got stuck in an endless render loop (FIX-LAGGING v3).

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

export type HeaderIslandOption = {
  id: string;
  glyph: string;
  color: string;
  label: string;
  description: string;
};

export type HeaderIsland = {
  stateOptions: HeaderIslandOption[];
  activeStateId: string | null;
  onStateChange: (id: string) => void;
  reviewed: boolean;
  onToggleReviewed: () => void;
  hasScorecard: boolean;
  isGeneratingScorecard: boolean;
  onGenerateScorecard: () => void;
} | null;

export type HeaderBrand = {
  label: string;
  showLogo: boolean;
} | null;

type HeaderActions = {
  setIsland: (island: HeaderIsland) => void;
  setBrand: (brand: HeaderBrand) => void;
  // A small page-owned control for the header's right edge (e.g. the cloud
  // status icon on Performance Review). Null on every other page.
  setAccessory: (accessory: ReactNode) => void;
};

type HeaderContent = {
  island: HeaderIsland;
  brand: HeaderBrand;
  accessory: ReactNode;
};

const HeaderActionsContext = createContext<HeaderActions | null>(null);
const HeaderContentContext = createContext<HeaderContent | null>(null);

export function HeaderActionsProvider({ children }: { children: ReactNode }) {
  const [island, setIsland] = useState<HeaderIsland>(null);
  const [brand, setBrand] = useState<HeaderBrand>(null);
  const [accessory, setAccessory] = useState<ReactNode>(null);
  // State setters are stable, so this value never changes after mount.
  const actions = useMemo(() => ({ setIsland, setBrand, setAccessory }), []);
  const content = useMemo(() => ({ island, brand, accessory }), [island, brand, accessory]);
  return (
    <HeaderActionsContext.Provider value={actions}>
      <HeaderContentContext.Provider value={content}>{children}</HeaderContentContext.Provider>
    </HeaderActionsContext.Provider>
  );
}

function useRequired<T>(value: T | null, hookName: string): T {
  if (!value) {
    throw new Error(`${hookName} must be used within HeaderActionsProvider`);
  }
  return value;
}

// For pages: the setters only. Never re-renders the caller.
export function useHeaderActions(): HeaderActions {
  return useRequired(useContext(HeaderActionsContext), "useHeaderActions");
}

// For AppHeader: what to draw.
export function useHeaderContent(): HeaderContent {
  return useRequired(useContext(HeaderContentContext), "useHeaderContent");
}
