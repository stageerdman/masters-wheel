"use client";

// Victory Wall state for Performance Review: a sibling of the Question
// Analysis wiring in PerformanceReview.script.ts (lazy load on select, one
// `claude` call per run, boolean + error slot per record), kept in its own
// hook so the 900-line script doesn't grow. Adds one thing QA doesn't
// have: an in-memory reveal set, so wins animate in only right after a
// successful run — never on a load from disk. See docs/victory-wall/SPEC.md.

import { useCallback, useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { message } from "@tauri-apps/plugin-dialog";
import { readVictoryWall, writeVictoryWall } from "@/lib/records";
import { generateVictoryWall as generateRealVictoryWall } from "@/lib/victoryWall/generate";
import type { VictoryWall } from "@/lib/victoryWall";
import { addNewResult, markRevealed } from "@/lib/victoryWall/view";
import type { VictoryWallControls } from "@/elements/VictoryWall/VictoryWall";

function withoutKey<T>(record: Record<string, T>, id: string): Record<string, T> {
  if (!(id in record)) return record;
  const next = { ...record };
  delete next[id];
  return next;
}

export function useVictoryWallData(selectedId: string | null, transcripts: Record<string, string | null>) {
  const [victoryWalls, setVictoryWalls] = useState<Record<string, VictoryWall | null>>({});
  const [victoryWallGenerating, setVictoryWallGenerating] = useState<Record<string, boolean>>({});
  const [victoryWallError, setVictoryWallError] = useState<Record<string, string>>({});
  const [revealIds, setRevealIds] = useState<ReadonlySet<string>>(() => new Set());

  // Lazily load the selected record's victory_wall.json once, caching the
  // null "not run yet" case too — same as the question-analysis load.
  useEffect(() => {
    if (!selectedId || !isTauri() || selectedId in victoryWalls) return;
    let cancelled = false;
    readVictoryWall(selectedId)
      .then((loaded) => {
        if (cancelled) return;
        setVictoryWalls((prev) => ({ ...prev, [selectedId]: loaded }));
      })
      .catch((error) => console.error("Failed to read victory wall:", selectedId, error));
    return () => {
      cancelled = true;
    };
  }, [selectedId, victoryWalls]);

  // On failure victoryWalls[id] is left untouched: the old wall stays
  // readable and the file on disk is never rewritten by a failed run.
  const generateVictoryWall = useCallback(
    (id: string) => {
      const transcriptRaw = transcripts[id];
      if (!transcriptRaw) {
        void message("This call needs a transcript before finding its wins.", {
          title: "No transcript yet",
          kind: "info",
        });
        return;
      }
      setVictoryWallGenerating((prev) => ({ ...prev, [id]: true }));
      setVictoryWallError((prev) => withoutKey(prev, id));
      generateRealVictoryWall(transcriptRaw)
        .then((fresh) => {
          setVictoryWalls((prev) => ({ ...prev, [id]: fresh }));
          setRevealIds((prev) => addNewResult(prev, id));
          writeVictoryWall(id, fresh).catch((error) => console.error("Failed to write victory wall:", id, error));
        })
        .catch((error) => {
          setVictoryWallError((prev) => ({ ...prev, [id]: String(error?.message ?? error) }));
        })
        .finally(() => {
          setVictoryWallGenerating((prev) => withoutKey(prev, id));
        });
    },
    [transcripts]
  );

  const controls: VictoryWallControls = {
    isGenerating: selectedId ? (victoryWallGenerating[selectedId] ?? false) : false,
    error: selectedId ? (victoryWallError[selectedId] ?? null) : null,
    reveal: selectedId ? revealIds.has(selectedId) : false,
    onGenerate: () => {
      if (selectedId) generateVictoryWall(selectedId);
    },
    onRevealed: () => {
      if (selectedId) setRevealIds((prev) => markRevealed(prev, selectedId));
    },
  };

  return {
    victoryWallFor: (id: string) => victoryWalls[id] ?? null,
    victoryWallControls: controls,
  };
}
