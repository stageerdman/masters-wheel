import { forwardRef, memo, type VideoHTMLAttributes } from "react";
import position from "./MediaPlayer.position.module.css";
import styles from "./MediaPlayer.styles.module.css";
import { useRenderCount } from "@/lib/perf/useRenderCount";

// Extra <video> attributes pass through; only the shared page uses them
// (controlsList="nodownload", preload="metadata").
type MediaPlayerProps = {
  title: string;
  src: string;
} & Omit<VideoHTMLAttributes<HTMLVideoElement>, "src" | "title">;

// Plays a record's real hero file (src is a local-media-server URL built
// by PerformanceReview.script.ts's heroStreamUrl, or the shared page's
// /page/<id>/video). The caller (Hero) only renders this once a hero file
// exists — see its "Upload video" button for the no-media case. Forwards
// its ref to the underlying <video> so a transcript line click elsewhere
// on the page can seek/play it (see Transcript's onSeek). Memoised: typing
// notes re-renders the page, and the player has nothing to redraw for it.
export const MediaPlayer = memo(forwardRef<HTMLVideoElement, MediaPlayerProps>(function MediaPlayer(
  { title, src, ...extra },
  ref
) {
  useRenderCount("MediaPlayer");
  return (
    <video
      ref={ref}
      className={`${styles.root} ${position.root} ${styles.video}`}
      data-construction
      src={src}
      controls
      aria-label={title}
      {...extra}
    />
  );
}));
