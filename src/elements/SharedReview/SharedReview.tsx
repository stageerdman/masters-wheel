"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Hero } from "@/elements/PerformanceReview/children/Hero/Hero";
import { Detail } from "@/elements/PerformanceReview/children/Detail/Detail";
import { snapshotToRecord, type ShareSnapshot } from "@/lib/sharing/snapshot";
import { visibleKinds } from "@/lib/sharing/readOnly";
import { formatBytes } from "@/lib/onedrive/panelText";
import { formatTimestamp } from "@/lib/transcript/formats";
import { usePageSnapshot } from "./SharedReview.script";
import position from "./SharedReview.position.module.css";
import styles from "./SharedReview.styles.module.css";

const noop = () => {};
// The read-only page never generates, uploads or edits anything.
const NO_VICTORY_WALL = { isGenerating: false, error: null, reveal: false, onGenerate: noop, onRevealed: noop };

// The public read-only Performance Review at mw.erdman.xyz/page/<id>: the
// app's own Hero and Detail with readOnly, no navigation (SPEC Part 2).
export function SharedReview() {
  const { pageId, state, retry } = usePageSnapshot();

  if (state.kind === "loading") return <Centred text="Loading…" />;
  if (state.kind === "notShared") {
    return <Centred text="This review isn't shared." subtext="Ask the person who sent it for a new link." />;
  }
  if (state.kind === "unreachable") {
    return (
      <Centred text="Can't reach the page.">
        <button type="button" className={`${styles.action} ${position.retry}`} data-construction onClick={retry}>
          Try again
        </button>
      </Centred>
    );
  }
  return <Ready pageId={pageId} snapshot={state.snapshot} />;
}

function Ready({ pageId, snapshot }: { pageId: string; snapshot: ShareSnapshot }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const [jumpingTo, setJumpingTo] = useState<number | null>(null);
  const record = useMemo(() => snapshotToRecord(snapshot, pageId), [snapshot, pageId]);
  const kinds = visibleKinds(record);
  const base = `/page/${encodeURIComponent(pageId)}`;
  const hasVideo = snapshot.video !== null && !videoFailed;

  useEffect(() => {
    document.title = record.title;
  }, [record.title]);

  // A first jump into a long shared call can take a few seconds (the player
  // reads the index, then OneDrive answers each media read in ~0.5 s), and
  // the native scrubber shows 0:00 until then. Say where it's going.
  function seek(seconds: number) {
    const video = videoRef.current;
    if (!video) return;
    setJumpingTo(seconds);
    video.currentTime = seconds;
    video.scrollIntoView({ block: "nearest" });
    video.play().catch(() => setJumpingTo(null));
  }
  const jumped = () => setJumpingTo(null);

  // One Download, placed twice: in the title row on desktop, under the video
  // on a phone (SPEC Part 2). CSS shows exactly one of them.
  const downloadLink = (placement: string) =>
    hasVideo ? (
      <a className={`${styles.action} ${placement}`} href={`${base}/download`} download data-construction>
        Download · {formatBytes(snapshot.video?.size ?? 0)}
      </a>
    ) : null;

  return (
    <main className={`${styles.root} ${position.root} ${kinds.length === 0 ? position.solo : ""}`} data-construction>
      <div className={position.hero} data-construction>
        <Hero
          video={record}
          heroSrc={hasVideo ? `${base}/video` : null}
          videoRef={videoRef}
          notes={record.notes}
          onNotesChange={noop}
          onOfferedAmountChange={noop}
          onOfferedCurrencyChange={noop}
          onDescriptionChange={noop}
          onDateChange={noop}
          onClosedDateChange={noop}
          onTitleChange={noop}
          onRequestVideoUpload={noop}
          titleAction={downloadLink(position.downloadDesktop)}
          readOnly
          mediaProps={{
            preload: "metadata",
            controlsList: "nodownload",
            onError: () => {
              setVideoFailed(true);
              jumped();
            },
            onPlaying: jumped,
            onPause: jumped,
          }}
        />
        {jumpingTo !== null && hasVideo && (
          <p className={`${styles.notice} ${position.notice}`} role="status" data-construction>
            Jumping to {formatTimestamp(jumpingTo)}…
          </p>
        )}
        {downloadLink(position.downloadPhone)}
        {snapshot.video !== null && videoFailed && (
          <p className={`${styles.notice} ${position.notice}`} role="status" data-construction>
            The video isn&apos;t available right now.
          </p>
        )}
      </div>
      {kinds.length > 0 && (
        <div className={position.detail} data-construction>
          <Detail
            video={record}
            kinds={kinds}
            readOnly
            splitKey="share-detail-split"
            onRequestTranscriptUpload={noop}
            onRequestGenerateTranscript={noop}
            transcriptGeneration={null}
            onStopGenerateTranscript={noop}
            onRetryGenerateTranscript={noop}
            onDismissGenerateTranscriptError={noop}
            onSeekTranscript={seek}
            onRenameTranscriptSpeaker={noop}
            canUndoTranscript={false}
            onUndoTranscript={noop}
            isGeneratingScorecard={false}
            onGenerateScorecard={noop}
            scorecardCriteria={snapshot.criteria?.map((c) => ({ ...c, prompt: "" })) ?? []}
            scorecardError={null}
            isGeneratingQuestionAnalysis={false}
            onGenerateQuestionAnalysis={noop}
            questionAnalysisError={null}
            isGeneratingClientCard={false}
            onGenerateClientCard={noop}
            clientCardError={null}
            victoryWall={NO_VICTORY_WALL}
            heroSrc={hasVideo ? `${base}/video` : null}
          />
        </div>
      )}
    </main>
  );
}

function Centred({ text, subtext, children }: { text: string; subtext?: string; children?: React.ReactNode }) {
  return (
    <main className={`${styles.root} ${position.centred}`} data-construction>
      <p className={styles.text} data-construction>
        {text}
      </p>
      {subtext && (
        <p className={styles.subtext} data-construction>
          {subtext}
        </p>
      )}
      {children}
    </main>
  );
}
