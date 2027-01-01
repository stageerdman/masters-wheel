"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { LinkSimple } from "@phosphor-icons/react";
import { AnchoredPopup } from "@/elements/AnchoredPopup/AnchoredPopup";
import { useAnchoredPopup } from "@/lib/useAnchoredPopup";
import { CONSENT, iconLabel, problemLabel, shareView } from "@/lib/sharing/shareText";
import { useRenderCount } from "@/lib/perf/useRenderCount";
import { useShare } from "./ShareControl.script";
import position from "./ShareControl.position.module.css";
import styles from "./ShareControl.styles.module.css";

type ShareControlProps = { spaceId: string; recordId: string };

// The Share icon beside the cloud at the header's right edge, and its
// popover (docs/share-page/SPEC.md Part 1). Same size, glyph weight, colour,
// hover, focus and popup shell as CloudStatus, so the pair reads as one set.
// All words come from src/lib/sharing/shareText.ts.
export function ShareControl({ spaceId, recordId }: ShareControlProps) {
  useRenderCount("ShareControl");
  const { anchorRef, open, anchorRect, toggleOpen, close } = useAnchoredPopup<HTMLButtonElement>();
  const { status, ui, act } = useShare(spaceId, recordId, open);
  const wasOpen = useRef(false);

  // Closing hands focus back to the icon, so keyboard users stay in place.
  useEffect(() => {
    if (wasOpen.current && !open) anchorRef.current?.focus();
    wasOpen.current = open;
  }, [open, anchorRef]);

  if (!status) return null;
  const label = iconLabel(status);
  const problem = problemLabel(status) !== null;
  const live = status.state === "live" && !problem;
  const v = shareView(status, ui);

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        className={`${styles.button} ${live ? styles.live : ""} ${position.button}`}
        data-construction
        title={label}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggleOpen}
      >
        <LinkSimple size={18} weight="regular" className={`${styles.glyph} ${position.glyph}`} data-construction aria-hidden />
        {problem && <span className={`${styles.dot} ${position.dot}`} data-construction aria-hidden />}
      </button>
      {open && anchorRect && (
        <AnchoredPopup anchorRect={anchorRect} onClose={close}>
          <div className={`${styles.panel} ${position.panel}`} role="dialog" aria-label="Share this review" data-construction>
            {v.notice && (
              <p className={styles.text} data-construction>
                <strong>{v.notice.lead}</strong> {v.notice.rest}
              </p>
            )}
            {v.stoppedLine && (
              <p className={`${styles.text} ${styles.settle}`} data-construction>
                {v.stoppedLine}
              </p>
            )}
            {v.showConsent && (
              <p className={styles.muted} data-construction>
                {CONSENT}
              </p>
            )}
            {v.primary && (
              <button
                type="button"
                autoFocus
                className={`${styles.primary} ${position.action}`}
                data-construction
                disabled={!v.primary.enabled}
                aria-busy={!v.primary.enabled}
                onClick={() => v.primary && v.primary.action !== "none" && void act(ui.confirming ? "stop" : v.primary.action)}
              >
                {v.primary.label}
              </button>
            )}
            {v.fix && (
              <Link className={`${styles.link} ${position.link}`} href={v.fix.href} data-construction onClick={close}>
                {v.fix.label}
              </Link>
            )}
            {v.secondary && (
              <button
                type="button"
                className={`${styles.quiet} ${position.quiet}`}
                data-construction
                onClick={() => void act(v.secondary === "stop" ? "confirm" : ui.confirming ? "back" : "cancel")}
              >
                {v.secondary === "stop" ? "Stop sharing" : "Cancel"}
              </button>
            )}
            <p className={styles.srOnly} aria-live="polite">
              {ui.justCopied ? "Link copied" : ui.justStopped ? "Link stopped" : ""}
            </p>
          </div>
        </AnchoredPopup>
      )}
    </>
  );
}
