import { useEffect, useRef, useState } from "react";
import type { PromptDraft } from "./types";
import { TagInput } from "../tags/TagInput";
import { Kbd } from "../../shared/ui/Kbd";
import styles from "./PromptForm.module.css";

interface Props {
  initial?: Partial<PromptDraft>;
  submitLabel: string;
  busy?: boolean;
  onSubmit: (draft: PromptDraft) => void;
  onCancel: () => void;
}

function autosize(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight, 420) + "px";
}

export function PromptForm({ initial, submitLabel, busy, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [output, setOutput] = useState(initial?.output_example ?? "");
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const outRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    autosize(bodyRef.current);
    autosize(outRef.current);
  }, []);

  function submit() {
    if (!body.trim()) {
      bodyRef.current?.focus();
      return;
    }
    onSubmit({
      title: title.trim() || "Untitled",
      body,
      output_example: output,
      tags,
    });
  }

  return (
    <div
      className={styles.form}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
          e.preventDefault();
          submit();
        }
      }}
    >
      <input
        className={styles.title}
        placeholder="Title — what does this prompt do?"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        autoFocus
      />

      <label className={styles.lbl}>Prompt</label>
      <textarea
        ref={bodyRef}
        className={styles.mono}
        placeholder="Paste the prompt you keep reusing…"
        value={body}
        onChange={(e) => {
          setBody(e.target.value);
          autosize(e.target);
        }}
        rows={4}
      />

      <label className={styles.lbl}>
        Output example <span className={styles.lblHint}>— the result that made it worth keeping</span>
      </label>
      <textarea
        ref={outRef}
        className={styles.mono}
        placeholder="Paste a representative output so future-you recognizes this at a glance."
        value={output}
        onChange={(e) => {
          setOutput(e.target.value);
          autosize(e.target);
        }}
        rows={3}
      />

      <label className={styles.lbl}>Tags</label>
      <TagInput value={tags} onChange={setTags} />

      <div className={styles.actions}>
        <button className={styles.cancel} type="button" onClick={onCancel}>
          Cancel
        </button>
        <button className={styles.save} type="button" onClick={submit} disabled={busy}>
          {busy ? "Saving…" : submitLabel}
          <Kbd onAccent>⌘↵</Kbd>
        </button>
      </div>
    </div>
  );
}
