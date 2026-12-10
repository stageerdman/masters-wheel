// What a viewer of a shared page sees in Detail: only views that have data
// (an empty view would offer a Generate button the viewer can't use).

import type { ContentKind, VideoRecord } from "../../elements/PerformanceReview/PerformanceReview.data";

const ORDER: ContentKind[] = ["questions", "clientCard", "scorecard", "wins", "transcript"];

const HAS_DATA: Record<ContentKind, (record: VideoRecord) => boolean> = {
  questions: (r) => r.questionAnalysis !== null,
  clientCard: (r) => r.clientCard !== null,
  scorecard: (r) => r.scorecard !== null,
  // Zero wins is a real result ("No clear wins on this call").
  wins: (r) => r.victoryWall !== null,
  transcript: (r) => r.transcriptRaw !== null,
};

export function visibleKinds(record: VideoRecord): ContentKind[] {
  return ORDER.filter((kind) => HAS_DATA[kind](record));
}
