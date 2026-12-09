"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CONSENT, TOOLTIP, buttonLabel, problemLabel, shareView } from "@/lib/sharing/shareText";
import { useShare } from "./ShareControl.script";
import position from "./ShareControl.position.module.css";
import styles from "./ShareControl.styles.module.css";

type ShareControlProps = { spaceId: string; recordId: string };

// One Share button in the Hero title row and its popover (SPEC Part 1).
// All words come from src/lib/sharing/shareText.ts.
export function ShareControl({ spaceId, recordId }: ShareControlProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { status, ui, act } = useShare(spaceId, recordId, open);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  if (!status) return null;
  const problem = problemLabel(status);
  const v = shareView(status, ui);

  return (
    <div ref={rootRef} className={position.root} data-construction>
      <button
        ref={buttonRef}
        type="button"
        className={`${styles.button} ${position.button}`}
        data-construction
        title={status.state === "none" ? TOOLTIP : undefined}
        aria-label={problem ?? undefined}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {buttonLabel(status)}
        {problem && <span className={`${styles.dot} ${position.dot}`} aria-hidden="true" />}
      </button>
      {open && (
        <div className={`${styles.panel} ${position.panel}`} role="dialog" aria-label="Share this review" data-construction>
          {v.notice && (
            <p className={styles.line} data-construction>
              <strong>{v.notice.lead}</strong> {v.notice.rest}
            </p>
          )}
          {v.stoppedLine && (
            <p className={`${styles.line} ${styles.settle}`} data-construction>
              {v.stoppedLine}
            </p>
          )}
          {v.showConsent && (
            <p className={`${styles.line} ${styles.muted}`} data-construction>
              {CONSENT}
            </p>
          )}
          {v.primary && (
            <button
              type="button"
              autoFocus
              className={`${styles.primary} ${position.full}`}
              data-construction
              disabled={!v.primary.enabled}
              aria-busy={!v.primary.enabled}
              onClick={() => v.primary && v.primary.action !== "none" && void act(ui.confirming ? "stop" : v.primary.action)}
            >
              {v.primary.label}
            </button>
          )}
          {v.fix && (
            <Link className={styles.link} href={v.fix.href} data-construction>
              {v.fix.label}
            </Link>
          )}
          {v.secondary && (
            <button
              type="button"
              className={`${styles.quiet} ${position.full}`}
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
      )}
    </div>
  );
}
