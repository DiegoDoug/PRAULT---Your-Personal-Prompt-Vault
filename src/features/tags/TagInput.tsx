import { useState, type KeyboardEvent } from "react";
import styles from "./TagInput.module.css";

interface Props {
  value: string[];
  onChange: (tags: string[]) => void;
}

export function TagInput({ value, onChange }: Props) {
  const [draft, setDraft] = useState("");

  function add(raw: string) {
    const t = raw.trim().toLowerCase().replace(/\s+/g, "-");
    if (t && !value.includes(t)) onChange([...value, t]);
    setDraft("");
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(draft);
    } else if (e.key === "Backspace" && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className={styles.wrap}>
      {value.map((t) => (
        <span key={t} className={styles.chip}>
          {t}
          <button
            type="button"
            className={styles.x}
            aria-label={`Remove ${t}`}
            onClick={() => onChange(value.filter((v) => v !== t))}
          >
            ×
          </button>
        </span>
      ))}
      <input
        className={styles.input}
        value={draft}
        placeholder={value.length ? "" : "add tags…"}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKey}
        onBlur={() => draft && add(draft)}
      />
    </div>
  );
}
