// SPEC §7.1: a weak row, open, offers its drill. Swapped in for the real
// ScorecardRow at bundle time (build.mjs); renders the real row unchanged,
// then a block that continues its open panel with "Take it to training".
import type { ComponentProps } from "react";
import { ScorecardRow as RealScorecardRow } from "@/elements/Scorecard/children/ScorecardRow/ScorecardRow";
import rowStyles from "@/elements/Scorecard/children/ScorecardRow/ScorecardRow.styles.module.css";
import cardStyles from "@/elements/Scorecard/Scorecard.styles.module.css";
import { drillForRow } from "./steps.mjs";
import { usePractised, useScorecardRun } from "./store";
import { takeToTraining } from "./handoff";
import own from "./ScorecardRow.module.css";

type Props = ComponentProps<typeof RealScorecardRow>;

/* eslint-disable @typescript-eslint/no-explicit-any */
const calls: any[] = (window as any).PROTOTYPE_DATA?.calls ?? [];

export function ScorecardRow(props: Props) {
  const run = useScorecardRun();
  const found = props.item.rating <= 2 ? drillForRow(calls, props.item) : null;
  const practised = usePractised(found ? `drill-${found.call.id}` : "");

  if (!found) return <RealScorecardRow {...props} />;
  const show = props.isExpanded && !run;
  const criterionName = props.criteria.find((c) => c.id === props.item.criterion)?.name ?? props.item.criterion;

  return (
    <div className={`${rowStyles.root} ${own.host}`} data-construction>
      <RealScorecardRow {...props} />
      {show && (
        <div className={`${rowStyles.panel} ${own.continue}`} data-construction>
          {practised && (
            <p className={`${cardStyles.statusSubtext} ${own.status}`} data-construction>
              Practised · {found.drill.doneNote}
            </p>
          )}
          <button
            type="button"
            className={cardStyles.generateButton}
            data-construction
            aria-label={`Take it to training: ${criterionName} drill with ${found.call.client}`}
            onClick={() => takeToTraining(found.call, props.item)}
          >
            Take it to training
          </button>
        </div>
      )}
    </div>
  );
}
