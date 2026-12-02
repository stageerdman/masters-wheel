// Turns the DUMMY DATA block (window.PROTOTYPE_DATA) into the app's real
// on-disk format, as { path: text } for the Tauri mock's in-memory file
// system. Same layout as presentation/loop-video/rig/fixtures.mjs.
/* eslint-disable @typescript-eslint/no-explicit-any */

const ROOT = "Master's Wheel";
const FOLDER = "Sales";
const SPACE = `${ROOT}/${FOLDER}`;
const NOW = "2026-12-02T09:00:00.000Z";
const j = (o: unknown) => JSON.stringify(o, null, 2);

function clock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function transcriptMd(lines: [number, string, string][]): string {
  return lines.map(([sec, who, text]) => `${clock(sec)} - ${who}\n  ${text}\n`).join("\n");
}

export function buildSeed(data: any): Record<string, string> {
  const vfs: Record<string, string> = {};
  vfs[`${ROOT}/spaces.json`] = j({
    spaces: [
      {
        id: "space-sales",
        name: data.space?.name ?? "Sales",
        icon: data.space?.icon ?? "compass",
        createdAt: "2026-09-01T08:00:00.000Z",
        folderName: FOLDER,
      },
    ],
    activeSpaceId: "space-sales",
  });
  vfs[`${SPACE}/settings.json`] = j({
    businessDescription: data.business ?? "",
    scorecardCriteria: data.criteria ?? [],
    scorecardSummaryPrompt: "One short sentence on the whole call.",
  });

  for (const call of data.calls ?? []) {
    const dir = `${SPACE}/records/${call.date} ${call.title}`;
    const state = call.state ?? null;
    vfs[`${dir}/meta.json`] = j({
      title: call.title,
      date: call.date,
      closedDate: state === "closed" ? call.date : null,
      state,
      offeredAmount: call.amount ?? null,
      offeredCurrency: call.amount == null ? null : (call.currency ?? "EUR"),
      description: "",
      reviewed: call.reviewed ?? true,
      openCount: 1,
    });
    vfs[`${dir}/transcript.md`] = transcriptMd(call.transcript ?? [[3, "You", "Thanks for joining today."]]);
    // SPEC §3.4: an empty placeholder, so records report heroFileName
    // "hero.mp4" and the player loads the inlined video (boot.ts).
    vfs[`${dir}/hero.mp4`] = "";
    if (call.scorecard) {
      vfs[`${dir}/scorecard.json`] = j({
        generatedAt: NOW,
        summary: call.scorecard.summary ?? "",
        items: call.scorecard.items.map((it: any) => ({
          criterion: it.criterion,
          rating: it.rating,
          reasoning: it.reasoning,
          timestamps: it.at ?? [],
        })),
      });
    }
    if (call.victoryWall) {
      vfs[`${dir}/victory_wall.json`] = j({
        generatedAt: NOW,
        wins: call.victoryWall.map((w: any, i: number) => ({
          id: `w${i + 1}`,
          type: w.type,
          quote: w.quote,
          timestampSec: w.at ?? null,
          clipStartSec: w.at == null ? null : Math.max(0, w.at - 2),
          clipEndSec: w.at == null ? null : w.at + 10,
          why: w.why,
        })),
      });
    }
    if (call.questions) {
      vfs[`${dir}/question_analysis.json`] = j({
        generatedAt: NOW,
        pairs: call.questions.map((p: any) => ({ question: p.q, answer: p.a, timestampSeconds: p.at ?? null })),
      });
    }
    if (call.clientCard) {
      vfs[`${dir}/client_card.json`] = j({ generatedAt: NOW, ...call.clientCard });
    }
  }

  const drill = data.drill;
  if (drill) {
    const persona = {
      name: drill.persona,
      background: "",
      responseLength: "short",
      emotionalOpenness: "guarded",
      languageStyle: "",
      limitingBeliefs: [],
      sourceRecordId: null,
    };
    vfs[`${SPACE}/training/close-drill/session.json`] = j({
      toolType: "chatRoleplay",
      name: drill.name,
      status: "open",
      lastUpdatedAt: NOW,
      notes: "",
      clips: [],
      learning: null,
      frameDrills: null,
      roleplay: {
        phase: "live",
        setupThread: [],
        setupSessionId: null,
        scenarioTitle: drill.name,
        scenarioMeta: drill.from ?? "",
        trainingObjective: drill.objective ?? "",
        difficulty: "medium",
        persona,
        lockedAssumptions: [],
        rounds: [
          {
            id: "r1",
            roundNumber: 1,
            turns: (drill.lines ?? []).map(([speaker, text]: [string, string], i: number) => ({ id: `t${i}`, speaker, text })),
            adjustmentPhrase: null,
            report: null,
            claudeSessionId: "proto-roleplay",
          },
        ],
        finalReport: null,
      },
    });
  }

  const coach = data.coach;
  if (coach) {
    vfs[`${SPACE}/agents/coach/agent.json`] = j({
      name: coach.name,
      nickname: coach.name,
      nicknameLocked: true,
      description: coach.description ?? "",
      instructions: coach.instructions ?? "",
      knowledgeFiles: [],
      availableSpaceIds: ["space-sales"],
    });
    (data.chats ?? []).forEach((chat: any, i: number) => {
      const id = `c${i + 1}`;
      vfs[`${SPACE}/chats/${id}.json`] = j({
        id,
        title: chat.title,
        createdAt: NOW,
        updatedAt: NOW,
        agentId: "coach",
        claudeSessionIds: {},
        contextUsage: {},
        tags: drill ? [{ resourceKind: "trainingSession", resourceId: "close-drill", state: "active" }] : [],
        messages: chat.messages.map(([role, text]: [string, string], k: number) => ({
          id: `${id}m${k}`,
          role,
          text,
          createdAt: NOW,
          ...(role === "assistant" ? { agentId: "coach" } : {}),
        })),
      });
    });
  }
  return vfs;
}
