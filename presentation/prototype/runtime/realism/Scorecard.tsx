// SPEC §4.3: the scorecard being generated, step by step. Swapped in for the
// real Scorecard at bundle time (build.mjs). Outside a run it renders the
// real element untouched; during a run it uses the real element's own
// markup and classes, and rows/summary land as the stub's steps end.
import { useState } from "react";
import type { ComponentProps } from "react";
import { Scorecard as RealScorecard } from "@/elements/Scorecard/Scorecard";
import { ScorecardRow } from "@/elements/Scorecard/children/ScorecardRow/ScorecardRow";
import position from "@/elements/Scorecard/Scorecard.position.module.css";
import styles from "@/elements/Scorecard/Scorecard.styles.module.css";
import wall from "@/elements/VictoryWall/VictoryWall.styles.module.css";
import { useScorecardRun } from "./store";
import type { ScorecardRun } from "./store";

type Props = ComponentProps<typeof RealScorecard>;

// The settle motion, once, no stagger (reduced-motion guarded in the CSS).
const SETTLE = { className: wall.reveal, style: { "--i": 0 } as React.CSSProperties };

function StatusLine({ run }: { run: ScorecardRun }) {
  const step = run.steps[run.stepIndex];
  if (!step) return null;
  return (
    <p className={`${styles.statusText} ${position.statusText}`} role="status" data-construction>
      {step.text}
    </p>
  );
}

export function Scorecard(props: Props) {
  const run = useScorecardRun();
  const [expandedCriterion, setExpandedCriterion] = useState<string | null>(null);

  if (!props.isGenerating || !run) return <RealScorecard {...props} />;

  const regenerate = props.scorecard !== null;
  const items = regenerate
    ? props.scorecard!.items
    : run.result.items.filter((item) => run.landed.includes(item.criterion));
  const summary = regenerate ? props.scorecard!.summary : run.showSummary ? run.result.summary : "";

  return (
    <div className={`${styles.root} ${position.root}`} data-construction>
      <div className={position.header} data-construction>
        <h2 className={`${styles.title} ${position.title}`} data-construction>
          Scorecard
        </h2>
      </div>
      <StatusLine run={run} />
      <ul className={position.list} data-construction>
        {items.map((item) => (
          <li key={item.criterion} {...(regenerate ? {} : SETTLE)}>
            <ScorecardRow
              item={item}
              criteria={props.criteria}
              isExpanded={expandedCriterion === item.criterion}
              onToggle={() =>
                setExpandedCriterion((current) => (current === item.criterion ? null : item.criterion))
              }
              onSeek={props.onSeek}
            />
          </li>
        ))}
      </ul>
      {summary && (
        <div
          className={regenerate ? position.summary : `${position.summary} ${SETTLE.className}`}
          style={regenerate ? undefined : SETTLE.style}
          data-construction
        >
          <p className={`${styles.summaryLabel} ${position.summaryLabel}`} data-construction>
            Summary
          </p>
          <p className={`${styles.summaryText} ${position.summaryText}`} data-construction>
            {summary}
          </p>
        </div>
      )}
    </div>
  );
}
