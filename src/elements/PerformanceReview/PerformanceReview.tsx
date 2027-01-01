"use client";

import { useCallback, useEffect, useRef } from "react";
import { useHeaderActions, type HeaderIslandOption } from "@/elements/AppHeader/AppHeader.context";
import { TranscriptUploadModal } from "@/elements/TranscriptUploadModal/TranscriptUploadModal";
import { GenerateTranscriptModal } from "@/elements/GenerateTranscriptModal/GenerateTranscriptModal";
import { VideoUploadModal } from "@/elements/VideoUploadModal/VideoUploadModal";
import { CALL_STATE_META, CALL_STATE_ORDER, type CallState } from "./PerformanceReview.data";
import { usePerformanceReviewData, useRecordDrop, useSingleFileDrop } from "./PerformanceReview.script";
import { Navigation } from "./children/Navigation/Navigation";
import { Hero } from "./children/Hero/Hero";
import { Detail } from "./children/Detail/Detail";
import { CloudStatus } from "./children/CloudStatus/CloudStatus";
import { ShareControl } from "./children/ShareControl/ShareControl";
import { getActiveSpace } from "@/lib/spaces/activeSpaceStore";
import { useRenderCount } from "@/lib/perf/useRenderCount";
import position from "./PerformanceReview.position.module.css";
import styles from "./PerformanceReview.styles.module.css";

const STATE_OPTIONS: HeaderIslandOption[] = CALL_STATE_ORDER.map((id) => ({
  id,
  glyph: CALL_STATE_META[id].glyph,
  color: CALL_STATE_META[id].color,
  label: CALL_STATE_META[id].label,
  description: CALL_STATE_META[id].description,
}));

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function PerformanceReview() {
  useRenderCount("PerformanceReview");
  const { setIsland, setBrand, setAccessory } = useHeaderActions();
  const {
    videos,
    selected,
    selectedId,
    setSelectedId,
    heroSrc,
    onNotesChange,
    updateMetaField,
    toggleReviewed,
    addRecordsFromPaths,
    removeRecord,
    removeHeroMedia,
    openRecordFolder,
    isTranscriptUploadOpen,
    transcriptUploadError,
    openTranscriptUpload,
    closeTranscriptUpload,
    importTranscript,
    importTranscriptText,
    isGenerateTranscriptOpen,
    generateTranscriptSourcePath,
    generateTranscriptRecordId,
    openGenerateTranscript,
    closeGenerateTranscript,
    transcriptGeneration,
    startGenerateTranscript,
    stopGenerateTranscript,
    retryGenerateTranscript,
    dismissGenerateTranscriptError,
    renameTranscriptSpeaker,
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
    victoryWallControls,
    isVideoUploadOpen,
    openVideoUpload,
    closeVideoUpload,
    uploadHeroVideo,
  } = usePerformanceReviewData();

  const videoRef = useRef<HTMLVideoElement>(null);

  // Stable, so the memoised transcript and scorecard skip notes keystrokes.
  const seekTranscript = useCallback((seconds: number) => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    videoEl.currentTime = seconds;
    videoEl.play();
  }, []);

  // Mutually exclusive: the "add a new record" drop handler is disabled
  // while either upload modal owns window-level drops, and vice versa —
  // see PerformanceReview.script.ts.
  const isDragActive = useRecordDrop(addRecordsFromPaths, !isTranscriptUploadOpen && !isVideoUploadOpen);
  const isTranscriptDragActive = useSingleFileDrop(importTranscript, isTranscriptUploadOpen);
  const isVideoDragActive = useSingleFileDrop(uploadHeroVideo, isVideoUploadOpen);

  useEffect(() => {
    setIsland({
      stateOptions: STATE_OPTIONS,
      activeStateId: selected?.state ?? null,
      onStateChange: (id) => {
        updateMetaField("state", id as CallState);
        if (id === "closed") {
          // Auto-fill the closed date the moment a call first becomes
          // closed; never overwrite a date the user already set manually.
          if (!selected?.closedDate) {
            updateMetaField("closedDate", todayIso());
          }
        } else if (selected?.closedDate) {
          // Closed date only makes sense for a won call — clear it the
          // moment the call is no longer closed.
          updateMetaField("closedDate", null);
        }
      },
      reviewed: selected?.reviewed ?? false,
      onToggleReviewed: toggleReviewed,
      hasScorecard: Boolean(selected?.scorecard),
      isGeneratingScorecard,
      onGenerateScorecard,
    });
    return () => setIsland(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id, selected?.state, selected?.closedDate, selected?.reviewed, selected?.scorecard, isGeneratingScorecard]);

  useEffect(() => {
    setBrand({ label: "Performance Review", showLogo: true });
    return () => setBrand(null);
  }, [setBrand]);

  // The cloud and Share icons live at the header's right edge on this page
  // only. Share needs a video to share. `videos` is a new array every render,
  // so CloudStatus reads titles through a ref: depending on `videos` would
  // rebuild the header on every keystroke and seek.
  const shareId = selected?.heroFileName ? selected.id : null;
  const videosRef = useRef(videos);
  useEffect(() => {
    videosRef.current = videos;
  });
  useEffect(() => {
    const titleOf = (recordId: string) => videosRef.current.find((video) => video.id === recordId)?.title;
    setAccessory(
      <div className={position.headerIcons} data-construction>
        <CloudStatus titleOf={titleOf} />
        {shareId && <ShareControl key={shareId} spaceId={getActiveSpace().id} recordId={shareId} />}
      </div>,
    );
    return () => setAccessory(null);
  }, [setAccessory, shareId]);

  return (
    <div className={`${styles.root} ${position.root}`} data-construction>
      <Navigation
        videos={videos}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onRemoveRecord={removeRecord}
        onRemoveMedia={removeHeroMedia}
        onOpenFolder={openRecordFolder}
      />
      {selected ? (
        <>
          <Hero
            video={selected}
            heroSrc={heroSrc}
            videoRef={videoRef}
            notes={selected.notes}
            onNotesChange={onNotesChange}
            onOfferedAmountChange={(value) => updateMetaField("offeredAmount", value)}
            onOfferedCurrencyChange={(value) => updateMetaField("offeredCurrency", value)}
            onDescriptionChange={(value) => updateMetaField("description", value)}
            onDateChange={(value) => updateMetaField("date", value)}
            onClosedDateChange={(value) => updateMetaField("closedDate", value)}
            onTitleChange={(value) => updateMetaField("title", value)}
            onRequestVideoUpload={openVideoUpload}
          />
          <Detail
            video={selected}
            onRequestTranscriptUpload={openTranscriptUpload}
            onRequestGenerateTranscript={openGenerateTranscript}
            transcriptGeneration={transcriptGeneration}
            onStopGenerateTranscript={() => selectedId && stopGenerateTranscript(selectedId)}
            onRetryGenerateTranscript={() => selectedId && retryGenerateTranscript(selectedId)}
            onDismissGenerateTranscriptError={() => selectedId && dismissGenerateTranscriptError(selectedId)}
            onSeekTranscript={seekTranscript}
            onRenameTranscriptSpeaker={renameTranscriptSpeaker}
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
            victoryWall={victoryWallControls}
            heroSrc={heroSrc}
          />
        </>
      ) : (
        <div className={position.emptyState} data-construction>
          <p className={styles.emptyStateText} data-construction>
            No records yet — drop a call recording anywhere here to add one.
          </p>
        </div>
      )}
      {isDragActive && (
        <div className={`${styles.dropOverlay} ${position.dropOverlay}`} data-construction aria-hidden="true">
          <p className={styles.dropOverlayText} data-construction>
            Drop to add a record
          </p>
        </div>
      )}
      <TranscriptUploadModal
        isOpen={isTranscriptUploadOpen}
        isDragActive={isTranscriptDragActive}
        error={transcriptUploadError}
        onFileSelected={importTranscript}
        onTextSubmitted={importTranscriptText}
        onClose={closeTranscriptUpload}
      />
      <GenerateTranscriptModal
        isOpen={isGenerateTranscriptOpen}
        sourcePath={generateTranscriptSourcePath}
        onStart={(sourcePath, selections) => {
          if (generateTranscriptRecordId) startGenerateTranscript(generateTranscriptRecordId, sourcePath, selections);
        }}
        onClose={closeGenerateTranscript}
      />
      <VideoUploadModal
        isOpen={isVideoUploadOpen}
        isDragActive={isVideoDragActive}
        onFileSelected={uploadHeroVideo}
        onClose={closeVideoUpload}
      />
    </div>
  );
}
