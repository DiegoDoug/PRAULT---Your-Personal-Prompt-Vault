import { forwardRef } from "react";
import type { Prompt } from "../prompts/types";
import { outputSnippet, relativeTime } from "../../shared/lib/format";
import { Tag } from "../../shared/ui/Tag";
import styles from "./ResultRow.module.css";

interface Props {
  prompt: Prompt;
  active: boolean;
  onSelect: () => void;
}

export const ResultRow = forwardRef<HTMLButtonElement, Props>(function ResultRow(
  { prompt, active, onSelect },
  ref,
) {
  const snippet = outputSnippet(prompt.output_example, 3, 64);
  return (
    <button
      ref={ref}
      className={`${styles.row} ${active ? styles.active : ""}`}
      onClick={onSelect}
      role="option"
      aria-selected={active}
    >
      <div className={styles.head}>
        <span className={styles.title}>{prompt.title}</span>
        <span className={styles.time}>{relativeTime(prompt.updated_at)}</span>
      </div>
      {snippet ? (
        <div className={styles.recognizer}>
          <span className={styles.outMark} aria-hidden>
            →
          </span>
          <pre className={styles.snippet}>{snippet}</pre>
        </div>
      ) : (
        <p className={styles.noSnippet}>No output example yet</p>
      )}
      {prompt.tags.length > 0 && (
        <div className={styles.tags}>
          {prompt.tags.slice(0, 4).map((t) => (
            <Tag key={t} label={t} />
          ))}
          {prompt.tags.length > 4 && (
            <span className={styles.tagMore}>+{prompt.tags.length - 4}</span>
          )}
        </div>
      )}
    </button>
  );
});
