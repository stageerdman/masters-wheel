"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { VictoryWall as VictoryWallData } from "@/lib/victoryWall";
import { victoryWallStatus, winCountLabel } from "@/lib/victoryWall/view";
import { WinCard } from "./children/WinCard/WinCard";
import position from "./VictoryWall.position.module.css";
import styles from "./VictoryWall.styles.module.css";

// Everything the pane needs from the session's run state, as one bundle so
// Detail and TextView thread a single prop (see PerformanceReview.victoryWall.ts).
export type VictoryWallControls = {
  isGenerating: boolean;
  error: string | null;
  // True right after a successful run, until onRevealed is called.
  reveal: boolean;
  onGenerate: () => void;
  onRevealed: () => void;
};

type VictoryWallProps = {
  data: VictoryWallData | null;
  heroSrc: string | null;
  controls: VictoryWallControls;
  // Shared page: the wins play, but nothing runs again.
  readOnly?: boolean;
};

// The salesperson's wins for one session, as a one-column feed of clip
// cards. Renders by victoryWallStatus (SPEC §5 "States"). Mount it with
// key = session id, so the reveal latch and playingId never leak across
// sessions.
export function VictoryWall({ data, heroSrc, controls, readOnly = false }: VictoryWallProps) {
  const { isGenerating, error, reveal, onGenerate, onRevealed } = controls;
  const [playingId, setPlayingId] = useState<string | null>(null);
  // Latch the reveal on the result it belongs to, so the animation keeps
  // its class after the parent clears `reveal` (onRevealed below).
  const [revealedAt, setRevealedAt] = useState<string | null>(null);
  if (reveal && data !== null && revealedAt !== data.generatedAt) setRevealedAt(data.generatedAt);
  const revealing = data !== null && revealedAt === data.generatedAt;

  useEffect(() => {
    if (reveal) onRevealed();
  }, [reveal, onRevealed]);

  const hasWins = data !== null && data.wins.length > 0;
  const feed = (notice: ReactNode, headerAction: ReactNode) =>
    data !== null && (
      <Feed
        data={data}
        heroSrc={heroSrc}
        revealing={revealing}
        playingId={playingId}
        onPlay={setPlayingId}
        notice={notice}
        headerAction={headerAction}
      />
    );

  if (readOnly && data !== null) {
    return hasWins ? feed(null, null) : <NoWins onAgain={null} notice={null} />;
  }

  const status = victoryWallStatus(data, isGenerating, error);
  switch (status) {
    case "notRun":
      return (
        <Centred>
          <PrimaryButton onClick={onGenerate}>Find my wins</PrimaryButton>
        </Centred>
      );
    case "running":
      return <Running />;
    case "error":
      return (
        <Centred>
          <ErrorLine message={error ?? ""} />
          <PrimaryButton onClick={onGenerate}>Try again</PrimaryButton>
        </Centred>
      );
    case "wins":
      return feed(null, <AgainButton onClick={onGenerate} />);
    case "noWins":
      return <NoWins onAgain={onGenerate} notice={null} />;
    case "rerunning":
      return hasWins ? feed(null, <FindingText />) : <Running />;
    case "rerunFailed":
      return hasWins
        ? feed(<ErrorLine message={error ?? ""} />, <AgainButton onClick={onGenerate} />)
        : <NoWins onAgain={onGenerate} notice={<ErrorLine message={error ?? ""} />} />;
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

type FeedProps = {
  data: VictoryWallData;
  heroSrc: string | null;
  revealing: boolean;
  playingId: string | null;
  onPlay: (winId: string) => void;
  notice: ReactNode;
  headerAction: ReactNode;
};

function Feed({ data, heroSrc, revealing, playingId, onPlay, notice, headerAction }: FeedProps) {
  const reveal = revealing ? styles.reveal : "";
  return (
    <div className={`${styles.root} ${position.root}`} data-construction>
      <div className={position.feed} data-construction>
        <div className={position.header} data-construction>
          <h2 className={`${styles.title} ${position.title}`} data-construction>
            Victory Wall
          </h2>
          <div className={position.headerSide} data-construction>
            <span className={`${styles.count} ${position.count} ${reveal}`} style={revealIndex(0)} data-construction>
              {winCountLabel(data.wins.length)}
            </span>
            {headerAction}
          </div>
        </div>
        {notice}
        {/* Keyed by run so a fresh result mounts fresh cards and the reveal replays. */}
        <ul key={data.generatedAt} className={position.list} data-construction>
          {data.wins.map((win, index) => (
            <li key={win.id} className={reveal} style={revealIndex(index + 1)} data-construction>
              <WinCard win={win} heroSrc={heroSrc} isPlaying={playingId === win.id} onPlay={onPlay} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function revealIndex(index: number): CSSProperties {
  return { "--i": index } as CSSProperties;
}

function Centred({ children }: { children: ReactNode }) {
  return (
    <div className={`${styles.root} ${position.root} ${position.empty}`} data-construction>
      {children}
    </div>
  );
}

function Running() {
  return (
    <Centred>
      <div className={position.statusBlock} role="status" data-construction>
        <p className={`${styles.statusText} ${position.statusText}`} data-construction>
          Finding your wins…
        </p>
        <p className={`${styles.statusSubtext} ${position.statusSubtext}`} data-construction>
          This can take a minute.
        </p>
      </div>
    </Centred>
  );
}

function NoWins({ onAgain, notice }: { onAgain: (() => void) | null; notice: ReactNode }) {
  return (
    <Centred>
      <p className={`${styles.noWinsTitle} ${position.noWinsTitle}`} data-construction>
        No clear wins on this call.
      </p>
      <p className={`${styles.statusSubtext} ${position.statusSubtext}`} data-construction>
        Nothing stood out enough to count.
      </p>
      {notice}
      {onAgain && <AgainButton onClick={onAgain} />}
    </Centred>
  );
}

function FindingText() {
  return (
    <p className={`${styles.statusText} ${position.statusText}`} role="status" data-construction>
      Finding your wins…
    </p>
  );
}

function ErrorLine({ message }: { message: string }) {
  return (
    <p className={`${styles.errorText} ${position.errorText}`} role="alert" data-construction>
      {message}
    </p>
  );
}

function PrimaryButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      className={`${styles.generateButton} ${position.generateButton}`}
      data-construction
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function AgainButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={`${styles.againButton} ${position.againButton}`} data-construction onClick={onClick}>
      Find again
    </button>
  );
}
