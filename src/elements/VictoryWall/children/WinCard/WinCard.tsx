"use client";

import { useEffect, useRef } from "react";
import { formatTimestamp } from "@/lib/transcript";
import type { Win } from "@/lib/victoryWall";
import { clipAriaLabel, clipLengthLabel, clipSrc, hasClip, shouldStopClip, winAriaLabel } from "@/lib/victoryWall/view";
import { WIN_TYPE_META } from "../../VictoryWall.data";
import { WinTypeIcon } from "../WinTypeIcon/WinTypeIcon";
import position from "./WinCard.position.module.css";
import styles from "./WinCard.styles.module.css";

type WinCardProps = {
  win: Win;
  heroSrc: string | null;
  // VictoryWall keeps one playingId; a card that stops being it pauses.
  isPlaying: boolean;
  onPlay: (winId: string) => void;
};

// One feed post: the win's clip of the session video on top (no new file —
// a #t= window of the hero stream with a hard stop at its end), then
// type → time → quote → why. Without a video or a placed time it's the
// text block alone.
export function WinCard({ win, heroSrc, isPlaying, onPlay }: WinCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const typeLabel = WIN_TYPE_META[win.type].label;
  const showClip = hasClip(win, heroSrc);
  const clipStart = win.clipStartSec ?? 0;
  const clipEnd = win.clipEndSec ?? 0;

  useEffect(() => {
    if (!isPlaying) videoRef.current?.pause();
  }, [isPlaying]);

  function handlePlay(video: HTMLVideoElement) {
    // Pressing play outside the window (or after the hard stop) replays the clip.
    if (video.currentTime < clipStart || shouldStopClip(video.currentTime, clipEnd)) {
      video.currentTime = clipStart;
    }
    onPlay(win.id);
  }

  function handleTimeUpdate(video: HTMLVideoElement) {
    // The #t= end is only a hint to the browser; this is the real stop.
    if (!video.paused && shouldStopClip(video.currentTime, clipEnd)) {
      video.pause();
      video.currentTime = clipEnd;
    }
  }

  return (
    <article
      className={`${styles.root} ${position.root}`}
      data-construction
      aria-label={winAriaLabel(typeLabel, win.timestampSec)}
    >
      {showClip && heroSrc !== null && (
        <video
          ref={videoRef}
          className={`${styles.media} ${position.media}`}
          data-construction
          src={clipSrc(heroSrc, clipStart, clipEnd)}
          controls
          preload="metadata"
          playsInline
          aria-label={clipAriaLabel(typeLabel, clipStart, clipEnd)}
          onPlay={(event) => handlePlay(event.currentTarget)}
          onTimeUpdate={(event) => handleTimeUpdate(event.currentTarget)}
        />
      )}
      <div className={position.text} data-construction>
        <div className={position.meta} data-construction>
          <span className={`${styles.type} ${position.type}`} data-construction>
            <WinTypeIcon type={win.type} />
            {typeLabel}
          </span>
          {win.timestampSec !== null && (
            <span className={`${styles.time} ${position.time}`} data-construction>
              {formatTimestamp(win.timestampSec)}
              {showClip && ` · ${clipLengthLabel(clipStart, clipEnd)}`}
            </span>
          )}
        </div>
        <blockquote className={`${styles.quote} ${position.quote}`} data-construction>
          “{win.quote}”
        </blockquote>
        <p className={`${styles.why} ${position.why}`} data-construction>
          {win.why}
        </p>
      </div>
    </article>
  );
}
