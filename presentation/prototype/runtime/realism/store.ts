// SPEC §4.3, §6, §7: a tiny external store for the realism layer: the
// scorecard run on screen, practised drills (kept in localStorage) and
// each drill's roleplay reply counter.
import { useSyncExternalStore } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Step = { text: string; ms: number; lands: string | null };
export type ScorecardRun = {
  callId: string;
  steps: Step[];
  stepIndex: number;
  landed: string[];
  showSummary: boolean;
  result: { summary: string; items: any[] };
};

const PRACTISED_KEY = "mw-proto-practised";
const listeners = new Set<() => void>();
let run: ScorecardRun | null = null;
let practised: string[] = readPractised();
const counters = new Map<string, number>();

function readPractised(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(PRACTISED_KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function emit() {
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function startRun(callId: string, steps: Step[], result: ScorecardRun["result"]) {
  run = { callId, steps, stepIndex: 0, landed: [], showSummary: false, result };
  emit();
}

// Step `index` has ended: land what it scored, move to the next.
export function finishStep(index: number) {
  if (!run) return;
  const step = run.steps[index];
  const landed = step?.lands && step.lands !== "summary" ? [...run.landed, step.lands] : run.landed;
  run = { ...run, stepIndex: index + 1, landed, showSummary: run.showSummary || step?.lands === "summary" };
  emit();
}

export function endRun() {
  run = null;
  emit();
}

export function useScorecardRun(): ScorecardRun | null {
  return useSyncExternalStore(subscribe, () => run, () => null);
}

export function getRun(): ScorecardRun | null {
  return run;
}

export function isPractised(drillId: string): boolean {
  return practised.includes(drillId);
}

export function markPractised(drillId: string) {
  if (practised.includes(drillId)) return;
  practised = [...practised, drillId];
  try {
    localStorage.setItem(PRACTISED_KEY, JSON.stringify(practised));
  } catch {
    /* storage blocked: practised lasts this visit only */
  }
  emit();
}

export function usePractised(drillId: string): boolean {
  return useSyncExternalStore(subscribe, () => practised.includes(drillId), () => false);
}

// §6: +1 per real message; reset by the hand-off.
export function nextReplyCount(drillId: string): number {
  const n = (counters.get(drillId) ?? 0) + 1;
  counters.set(drillId, n);
  return n;
}

export function resetReplies(drillId: string) {
  counters.set(drillId, 0);
}
