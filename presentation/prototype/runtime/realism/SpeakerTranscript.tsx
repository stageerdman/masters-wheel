// SPEC §3.5: the transcript follows the call video. Swapped in for the real
// SpeakerTranscript at bundle time (build.mjs); renders the real element.
// When the caller tracks playback itself (Training Room passes activeIndex),
// everything passes through untouched.
import { useEffect, useState } from "react";
import type { ComponentProps } from "react";
import { SpeakerTranscript as RealSpeakerTranscript } from "@/elements/SpeakerTranscript/SpeakerTranscript";
import { activeEntryIndex } from "@/lib/transcript";

type Props = ComponentProps<typeof RealSpeakerTranscript>;

// The page's one <video> (Performance Review's MediaPlayer), re-found when
// another call is selected and the element is replaced.
function usePageVideo(enabled: boolean): HTMLVideoElement | null {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const find = () => setVideo(document.querySelector("video"));
    find();
    const observer = new MutationObserver(find);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [enabled]);
  return enabled ? video : null;
}

export function SpeakerTranscript(props: Props) {
  const tracked = props.activeIndex !== undefined;
  const video = usePageVideo(!tracked);
  const [time, setTime] = useState<number | null>(null);

  useEffect(() => {
    if (!video) {
      setTime(null);
      return;
    }
    const update = () => setTime(video.currentTime);
    const events = ["timeupdate", "seeked", "play"] as const;
    for (const e of events) video.addEventListener(e, update);
    return () => {
      for (const e of events) video.removeEventListener(e, update);
    };
  }, [video]);

  if (tracked || time === null) return <RealSpeakerTranscript {...props} />;
  return <RealSpeakerTranscript {...props} activeIndex={activeEntryIndex(props.entries, time)} />;
}
