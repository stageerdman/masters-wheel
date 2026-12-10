import { Transcript } from "@/elements/Transcript/Transcript";
import { Scorecard } from "@/elements/Scorecard/Scorecard";
import { QuestionAnalysis } from "@/elements/QuestionAnalysis/QuestionAnalysis";
import { ClientCard } from "@/elements/ClientCard/ClientCard";
import { VictoryWall, type VictoryWallControls } from "@/elements/VictoryWall/VictoryWall";
import type { ContentKind, VideoRecord } from "@/elements/PerformanceReview/PerformanceReview.data";
import type { TranscriptGenerationState } from "@/lib/transcript/generate";
import type { ScorecardCriterionDef } from "@/lib/settings";

type TextViewProps = {
  kind: ContentKind;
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
  // A shared page: no generate, rename, undo or copy controls.
  readOnly?: boolean;
};

// Renders whichever text type is active.
export function TextView({
  kind,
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
  readOnly = false,
}: TextViewProps) {
  if (kind === "questions") {
    return (
      <QuestionAnalysis
        data={video.questionAnalysis}
        isGenerating={isGeneratingQuestionAnalysis}
        onGenerate={onGenerateQuestionAnalysis}
        onSeek={onSeekTranscript}
        error={questionAnalysisError}
      />
    );
  }

  if (kind === "transcript") {
    return (
      <Transcript
        rawText={video.transcriptRaw}
        generation={transcriptGeneration}
        onRequestUpload={onRequestTranscriptUpload}
        onRequestGenerate={onRequestGenerateTranscript}
        onStopGenerate={onStopGenerateTranscript}
        onRetryGenerate={onRetryGenerateTranscript}
        onDismissGenerateError={onDismissGenerateTranscriptError}
        onSeek={onSeekTranscript}
        onRenameSpeaker={onRenameTranscriptSpeaker}
        canUndo={canUndoTranscript}
        onUndo={onUndoTranscript}
        readOnly={readOnly}
      />
    );
  }

  if (kind === "clientCard") {
    return (
      <ClientCard
        data={video.clientCard}
        title={video.title}
        isGenerating={isGeneratingClientCard}
        onGenerate={onGenerateClientCard}
        error={clientCardError}
        readOnly={readOnly}
      />
    );
  }

  if (kind === "wins") {
    // Keyed per call so the clip player and reveal state reset when switching calls.
    return <VictoryWall key={video.id} data={video.victoryWall} heroSrc={heroSrc} controls={victoryWall} readOnly={readOnly} />;
  }

  if (kind === "scorecard") {
    return (
      <Scorecard
        scorecard={video.scorecard}
        isGenerating={isGeneratingScorecard}
        onGenerate={onGenerateScorecard}
        onSeek={onSeekTranscript}
        criteria={scorecardCriteria}
        error={scorecardError}
      />
    );
  }

  const exhaustive: never = kind;
  return exhaustive;
}
