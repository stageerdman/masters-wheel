"use client";

import { useState, type ReactNode, type RefObject, type VideoHTMLAttributes } from "react";
import { MediaPlayer } from "@/elements/MediaPlayer/MediaPlayer";
import { useRenderCount } from "@/lib/perf/useRenderCount";
import { MetaPanel } from "./children/MetaPanel/MetaPanel";
import { CALL_STATE_META, humanDate, type VideoRecord } from "@/elements/PerformanceReview/PerformanceReview.data";
import position from "./Hero.position.module.css";
import styles from "./Hero.styles.module.css";

type HeroProps = {
  video: VideoRecord;
  heroSrc: string | null;
  videoRef: RefObject<HTMLVideoElement | null>;
  notes: string;
  onNotesChange: (value: string) => void;
  onOfferedAmountChange: (value: number | null) => void;
  onOfferedCurrencyChange: (value: string | null) => void;
  onDescriptionChange: (value: string) => void;
  onDateChange: (value: string) => void;
  onClosedDateChange: (value: string | null) => void;
  onTitleChange: (value: string) => void;
  onRequestVideoUpload: () => void;
  // The title row's right slot: Download on a shared page. (Share lives in
  // the app header, beside the cloud.)
  titleAction?: ReactNode;
  // A shared page: no rename, no editing, notes as plain text (SPEC Part 2).
  readOnly?: boolean;
  // Media extras only the shared page passes (controlsList="nodownload").
  mediaProps?: Omit<VideoHTMLAttributes<HTMLVideoElement>, "src" | "title">;
};

// MetaPanel's words as one plain line: date · outcome · amount.
function factsLine(video: VideoRecord): string {
  const amount =
    video.offeredAmount !== null ? `${video.offeredAmount.toLocaleString("en-GB")} ${video.offeredCurrency ?? ""}`.trim() : null;
  const outcome = video.state ? CALL_STATE_META[video.state].label : null;
  return [video.date ? humanDate(video.date) : null, outcome, amount].filter(Boolean).join(" · ");
}

export function Hero({
  video,
  heroSrc,
  videoRef,
  notes,
  onNotesChange,
  onOfferedAmountChange,
  onOfferedCurrencyChange,
  onDescriptionChange,
  onDateChange,
  onClosedDateChange,
  onTitleChange,
  onRequestVideoUpload,
  titleAction,
  readOnly = false,
  mediaProps,
}: HeroProps) {
  useRenderCount("Hero");
  const [isEditingTitle, setIsEditingTitle] = useState(false);

  // Switching to a different record while mid-edit shouldn't leave the
  // title input open against the newly selected record. Adjusted during
  // render (React's recommended pattern for this) rather than an effect.
  const [renderedForId, setRenderedForId] = useState(video.id);
  if (video.id !== renderedForId) {
    setRenderedForId(video.id);
    setIsEditingTitle(false);
  }

  return (
    <section className={`${styles.root} ${position.root}`} data-construction>
      <div key={`title-${video.id}`} className={`${styles.pageTurn} ${position.titleBlock}`} data-construction>
        {readOnly && (
          <p className={styles.eyebrow} data-construction>
            Shared review
          </p>
        )}
        <div className={position.titleRow} data-construction>
        {readOnly ? (
          <h1 className={`${styles.title} ${styles.titleStatic} ${position.title}`} data-construction>
            {video.title}
          </h1>
        ) : isEditingTitle ? (
          <input
            className={`${styles.titleInput} ${position.titleInput}`}
            data-construction
            value={video.title}
            autoFocus
            onChange={(event) => onTitleChange(event.target.value)}
            onBlur={() => setIsEditingTitle(false)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === "Escape") {
                event.currentTarget.blur();
              }
            }}
            aria-label="Record title"
          />
        ) : (
          <h1
            className={`${styles.title} ${position.title}`}
            data-construction
            onClick={() => setIsEditingTitle(true)}
            title="Click to rename"
          >
            {video.title}
          </h1>
        )}
        {titleAction}
        </div>
        {readOnly ? (
          <>
            {factsLine(video) && (
              <p className={styles.facts} data-construction>
                {factsLine(video)}
              </p>
            )}
            {video.description && (
              <p className={styles.facts} data-construction>
                {video.description}
              </p>
            )}
          </>
        ) : (
        <MetaPanel
          offeredAmount={video.offeredAmount}
          offeredCurrency={video.offeredCurrency}
          description={video.description}
          date={video.date}
          closedDate={video.closedDate}
          isWon={video.state === "closed"}
          outcomeLabel={video.state ? CALL_STATE_META[video.state].label : null}
          onOfferedAmountChange={onOfferedAmountChange}
          onOfferedCurrencyChange={onOfferedCurrencyChange}
          onDescriptionChange={onDescriptionChange}
          onDateChange={onDateChange}
          onClosedDateChange={onClosedDateChange}
        />
        )}
      </div>
      <div className={position.mediaSlot} data-construction>
        {heroSrc ? (
          <MediaPlayer ref={videoRef} title={video.title} src={heroSrc} {...mediaProps} />
        ) : readOnly ? null : (
          <button
            type="button"
            className={`${styles.uploadButton} ${position.uploadButton}`}
            data-construction
            onClick={onRequestVideoUpload}
          >
            Upload video
          </button>
        )}
      </div>
      <div key={`text-${video.id}`} className={`${styles.pageTurn} ${position.textSlot}`} data-construction>
        {readOnly ? (
          notes.trim() && (
            <div className={`${styles.notesText} ${position.notes} ${position.notesReadOnly}`} data-construction role="region" aria-label="Notes">
              {notes}
            </div>
          )
        ) : (
          <textarea
            className={`${styles.notes} ${position.notes}`}
            data-construction
            value={notes}
            onChange={(event) => onNotesChange(event.target.value)}
            placeholder="Notes"
            aria-label="Notes"
          />
        )}
      </div>
    </section>
  );
}
