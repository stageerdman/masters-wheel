"use client";

import { SplitRail } from "@/elements/SplitRail/SplitRail";
import { TextView } from "@/elements/TextView/TextView";
import { useSplitRail } from "@/lib/splitRail";
import { useRenderCount } from "@/lib/perf/useRenderCount";
import { CONTENT_KIND_META, CONTENT_KIND_ORDER, type ContentKind, type VideoRecord } from "@/elements/PerformanceReview/PerformanceReview.data";
import type { TranscriptGenerationState } from "@/lib/transcript/generate";
import type { ScorecardCriterionDef } from "@/lib/settings";
import type { VictoryWallControls } from "@/elements/VictoryWall/VictoryWall";
import position from "./Detail.position.module.css";
import styles from "./Detail.styles.module.css";

type DetailProps = {
  video: VideoRecord;
  onRequestTranscriptUpload: () => void;
  onRequestGenerateTranscript: () => void;
  transcriptGeneration: TranscriptGenerationState | null;
  onStopGenerateTranscript: () => void;
  onRetryGenerateTranscript: () => void;
  onDismissGenerateTranscriptError: () => void;
  onSeekTranscript: (seconds: number) => void;
  onRenameTranscriptSpeaker: (from: string, to: string) => void;
  canUndoTranscript: boolean;
  onUndoTranscript: () => void;
  isGeneratingScorecard: boolean;
  onGenerateScorecard: () => void;
  scorecardCriteria: ScorecardCriterionDef[];
  scorecardError: string | null;
  isGeneratingQuestionAnalysis: boolean;
  onGenerateQuestionAnalysis: () => void;
  questionAnalysisError: string | null;
  isGeneratingClientCard: boolean;
  onGenerateClientCard: () => void;
  clientCardError: string | null;
  victoryWall: VictoryWallControls;
  heroSrc: string | null;
  // A shared page shows only views with data, read-only, with its own split.
  kinds?: ContentKind[];
  readOnly?: boolean;
  splitKey?: string;
};

export function Detail({
  video,
  onRequestTranscriptUpload,
  onRequestGenerateTranscript,
  transcriptGeneration,
  onStopGenerateTranscript,
  onRetryGenerateTranscript,
  onDismissGenerateTranscriptError,
  onSeekTranscript,
  onRenameTranscriptSpeaker,
  canUndoTranscript,
  onUndoTranscript,
  isGeneratingScorecard,
  onGenerateScorecard,
  scorecardCriteria,
  scorecardError,
  isGeneratingQuestionAnalysis,
  onGenerateQuestionAnalysis,
  questionAnalysisError,
  isGeneratingClientCard,
  onGenerateClientCard,
  clientCardError,
  victoryWall,
  heroSrc,
  kinds = CONTENT_KIND_ORDER,
  readOnly = false,
  splitKey = "performance-review-detail-split",
}: DetailProps) {
  useRenderCount("Detail");
  const {
    railRef,
    linePx,
    topKinds,
    bottomKind,
    isSplit,
    activeTop,
    selectTop,
    beginLineDrag,
    beginBadgeDrag,
    dragOffset,
  } = useSplitRail(kinds, splitKey);

  return (
    <aside className={`${styles.root} ${position.root}`} data-construction>
      <div key={video.id} className={`${styles.pageTurn} ${position.panes}`} data-construction>
        <div
          className={position.pane}
          data-construction
          style={isSplit && linePx !== null ? { flex: `0 0 ${linePx}px` } : undefined}
        >
          <TextView
            kind={activeTop}
            video={video}
            readOnly={readOnly}
            onRequestTranscriptUpload={onRequestTranscriptUpload}
            onRequestGenerateTranscript={onRequestGenerateTranscript}
            transcriptGeneration={transcriptGeneration}
            onStopGenerateTranscript={onStopGenerateTranscript}
            onRetryGenerateTranscript={onRetryGenerateTranscript}
            onDismissGenerateTranscriptError={onDismissGenerateTranscriptError}
            onSeekTranscript={onSeekTranscript}
            onRenameTranscriptSpeaker={onRenameTranscriptSpeaker}
            canUndoTranscript={canUndoTranscript}
            onUndoTranscript={onUndoTranscript}
            isGeneratingScorecard={isGeneratingScorecard}
            onGenerateScorecard={onGenerateScorecard}
            scorecardCriteria={scorecardCriteria}
            scorecardError={scorecardError}
            isGeneratingQuestionAnalysis={isGeneratingQuestionAnalysis}
            onGenerateQuestionAnalysis={onGenerateQuestionAnalysis}
            questionAnalysisError={questionAnalysisError}
            isGeneratingClientCard={isGeneratingClientCard}
            onGenerateClientCard={onGenerateClientCard}
            clientCardError={clientCardError}
            victoryWall={victoryWall}
            heroSrc={heroSrc}
          />
        </div>
        {isSplit && bottomKind && (
          <>
            <div
              className={`${styles.divider} ${position.divider}`}
              data-construction
              aria-hidden="true"
            />
            <div className={position.pane} data-construction>
              <TextView
                kind={bottomKind}
                video={video}
                readOnly={readOnly}
                onRequestTranscriptUpload={onRequestTranscriptUpload}
                onRequestGenerateTranscript={onRequestGenerateTranscript}
                transcriptGeneration={transcriptGeneration}
                onStopGenerateTranscript={onStopGenerateTranscript}
                onRetryGenerateTranscript={onRetryGenerateTranscript}
                onDismissGenerateTranscriptError={onDismissGenerateTranscriptError}
                onSeekTranscript={onSeekTranscript}
                onRenameTranscriptSpeaker={onRenameTranscriptSpeaker}
                canUndoTranscript={canUndoTranscript}
                onUndoTranscript={onUndoTranscript}
                isGeneratingScorecard={isGeneratingScorecard}
                onGenerateScorecard={onGenerateScorecard}
                scorecardCriteria={scorecardCriteria}
                scorecardError={scorecardError}
                isGeneratingQuestionAnalysis={isGeneratingQuestionAnalysis}
                onGenerateQuestionAnalysis={onGenerateQuestionAnalysis}
                questionAnalysisError={questionAnalysisError}
                isGeneratingClientCard={isGeneratingClientCard}
                onGenerateClientCard={onGenerateClientCard}
                clientCardError={clientCardError}
                victoryWall={victoryWall}
                heroSrc={heroSrc}
              />
            </div>
          </>
        )}
      </div>
      <div className={position.railSlot} data-construction>
        <SplitRail
          railRef={railRef}
          metaFor={(kind) => CONTENT_KIND_META[kind]}
          linePx={linePx}
          topKinds={topKinds}
          bottomKind={bottomKind}
          activeTop={activeTop}
          onSelectTop={selectTop}
          onLinePointerDown={beginLineDrag}
          onBadgePointerDown={beginBadgeDrag}
          dragOffset={dragOffset}
        />
      </div>
    </aside>
  );
}
