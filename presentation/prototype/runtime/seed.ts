// Turns the DUMMY DATA block (window.PROTOTYPE_DATA) into the app's real
// on-disk format, as { path: text } for the Tauri mock's in-memory file
// system. Same layout as presentation/loop-video/rig/fixtures.mjs.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { weakItem } from "./realism/steps.mjs";

const ROOT = "Master's Wheel";
const FOLDER = "Sales";
export const SPACE = `${ROOT}/${FOLDER}`;
const NOW = "2026-12-02T09:00:00.000Z";
const j = (o: unknown) => JSON.stringify(o, null, 2);

export function recordId(call: any): string {
  return `${call.date} ${call.title}`;
}

export function drillPath(call: any): string {
  return `${SPACE}/training/drill-${call.id}/session.json`;
}

// §7.3: a call's drill as a live chatRoleplay session at its opening
// lines, or null when the call has no weak row with a drill. `idPrefix`
// makes turn ids fresh for each hand-off (§7.2).
export function drillSession(call: any, criteria: any[], lastUpdatedAt: string, idPrefix: string): any {
  const item = weakItem(call);
  const drill = item?.drill;
  if (!drill) return null;
  const criterionName = criteria.find((c) => c.id === item.criterion)?.name ?? item.criterion;
  const name = `${criterionName} drill — ${call.client}`;
  return {
    toolType: "chatRoleplay",
    name,
    status: "open",
    lastUpdatedAt,
    notes: "",
    clips: [],
    learning: null,
    frameDrills: null,
    roleplay: {
      phase: "live",
      setupThread: [],
      setupSessionId: null,
      scenarioTitle: name,
      scenarioMeta: `From ${call.title}`,
      trainingObjective: drill.objective ?? "",
      difficulty: "medium",
      persona: {
        name: call.client,
        background: "",
        responseLength: "short",
        emotionalOpenness: "guarded",
        languageStyle: "",
        limitingBeliefs: [],
        sourceRecordId: recordId(call),
      },
      lockedAssumptions: [],
      rounds: [
        {
          id: "r1",
          roundNumber: 1,
          turns: (drill.lines ?? []).map(([speaker, text]: [string, string], i: number) => ({
            id: `${idPrefix}${i}`,
            speaker,
            text,
          })),
          adjustmentPhrase: null,
          report: null,
          claudeSessionId: "proto-roleplay",
        },
      ],
      finalReport: null,
    },
  };
}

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
    const dir = `${SPACE}/records/${recordId(call)}`;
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
    // §4.1, §5: live calls start without a scorecard and wins, so the
    // viewer can watch them being generated.
    if (call.scorecard && !call.live) {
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
    if (call.victoryWall && !call.live) {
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

  // §7.3: one drill per call, newest (Marta's) first, a day apart going back.
  let drills = 0;
  for (const call of data.calls ?? []) {
    const updated = new Date(Date.parse(NOW) - drills * 86400000).toISOString();
    const session = drillSession(call, data.criteria ?? [], updated, "t");
    if (!session) continue;
    vfs[drillPath(call)] = j(session);
    drills++;
  }
  const coachDrill = (data.calls ?? []).find((c: any) => c.id === "marta-discovery" && weakItem(c)?.drill);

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
        tags: coachDrill
          ? [{ resourceKind: "trainingSession", resourceId: `drill-${coachDrill.id}`, state: "active" }]
          : [],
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
