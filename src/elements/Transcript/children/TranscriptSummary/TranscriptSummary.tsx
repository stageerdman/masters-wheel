import position from "./TranscriptSummary.position.module.css";
import styles from "./TranscriptSummary.styles.module.css";

// The call's written summary (from Markdown call notes), shown above the
// speaker lines. Paragraph breaks from the source are kept.
export function TranscriptSummary({ summary }: { summary: string }) {
  return (
    <section className={`${styles.root} ${position.root}`} data-construction aria-label="Call summary">
      <h3 className={`${styles.label} ${position.label}`} data-construction>
        Summary
      </h3>
      <p className={`${styles.text} ${position.text}`} data-construction>
        {summary}
      </p>
    </section>
  );
}
