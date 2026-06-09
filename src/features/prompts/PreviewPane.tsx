import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Prompt, PromptDraft } from "./types";
import { PromptForm } from "./PromptForm";
import { copyText } from "../../shared/lib/clipboard";
import { useToast } from "../../shared/ui/Toast";
import { relativeTime } from "../../shared/lib/format";
import { CopyIcon, CheckIcon, HistoryIcon, TrashIcon } from "../../shared/ui/icons";
import { Modal } from "../../shared/ui/Modal";
import { Kbd } from "../../shared/ui/Kbd";
import { Tag } from "../../shared/ui/Tag";
import styles from "./PreviewPane.module.css";

interface Props {
  prompt: Prompt;
  editing: boolean;
  onEdit: (on: boolean) => void;
  onSave: (draft: PromptDraft) => Promise<void>;
  onDelete: () => Promise<void>;
  onCopied: () => void;
  versionCount: number;
}

export function PreviewPane({
  prompt,
  editing,
  onEdit,
  onSave,
  onDelete,
  onCopied,
  versionCount,
}: Props) {
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [delText, setDelText] = useState("");
  const [copied, setCopied] = useState(false);

  const canDelete = delText.trim().toLowerCase() === "delete";

  function openDelete() {
    setDelText("");
    setConfirmDel(true);
  }

  async function runDelete() {
    if (!canDelete) return;
    await onDelete();
    setConfirmDel(false);
    toast("Prompt deleted");
  }

  async function copy() {
    const ok = await copyText(prompt.body);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
      onCopied();
    } else {
      toast("Couldn't access clipboard — select the text and press ⌘C", "error");
    }
  }

  if (editing) {
    return (
      <div className={styles.pane}>
        <PromptForm
          initial={prompt}
          submitLabel="Save changes"
          busy={busy}
          onCancel={() => onEdit(false)}
          onSubmit={async (draft) => {
            setBusy(true);
            try {
              await onSave(draft);
              toast("Saved");
              onEdit(false);
            } catch {
              toast("Save failed — try again", "error");
            } finally {
              setBusy(false);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className={styles.pane}>
      <header className={styles.header}>
        <h1 className={styles.title}>{prompt.title}</h1>
        <div className={styles.meta}>
          <span>Updated {relativeTime(prompt.updated_at)}</span>
          <span className={styles.dot}>·</span>
          <span>
            Used {prompt.use_count} {prompt.use_count === 1 ? "time" : "times"}
          </span>
        </div>
        {prompt.tags.length > 0 && (
          <div className={styles.tags}>
            {prompt.tags.map((t) => (
              <Tag key={t} label={t} tone="accent" />
            ))}
          </div>
        )}
      </header>

      <div className={styles.actions}>
        <button
          className={`${styles.primary} ${copied ? styles.copied : ""}`}
          onClick={copy}
          aria-live="polite"
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? "Copied" : "Copy prompt"}
          <Kbd onAccent>⌘C</Kbd>
        </button>
        <div className={styles.secondary}>
          <button className={styles.ghost} onClick={() => onEdit(true)}>
            Edit
          </button>
          <button
            className={styles.ghost}
            onClick={() => navigate(`/p/${prompt.id}/history`)}
            title="Version history"
          >
            <HistoryIcon />
            History
            {versionCount > 0 && <span className={styles.count}>{versionCount}</span>}
          </button>
        </div>
        <button className={styles.iconDanger} onClick={openDelete} aria-label="Delete prompt">
          <TrashIcon />
        </button>
      </div>

      <div className={styles.scroll}>
        <section className={styles.block}>
          <div className={styles.blockHead}>Prompt</div>
          <pre className={`${styles.mono} ${styles.payload}`}>{prompt.body}</pre>
        </section>

        <section className={styles.block}>
          <div className={styles.blockHead}>
            <span className={styles.outMark}>→</span> Output example
          </div>
          {prompt.output_example.trim() ? (
            <pre className={`${styles.mono} ${styles.output}`}>{prompt.output_example}</pre>
          ) : (
            <p className={styles.addOutput}>
              Add the output that made this prompt worth keeping — it’s how you’ll recognize it later.
            </p>
          )}
        </section>
      </div>

      <Modal open={confirmDel} onClose={() => setConfirmDel(false)} title="Delete prompt">
        <div className={styles.confirm}>
          <h2 className={styles.confirmTitle}>Delete “{prompt.title}”?</h2>
          <p className={styles.confirmBody}>This permanently removes:</p>
          <ul className={styles.removeList}>
            <li>the prompt and its output example</li>
            <li>
              all {versionCount > 0 ? versionCount : ""} saved{" "}
              {versionCount === 1 ? "version" : "versions"} in its history
            </li>
          </ul>
          <p className={styles.confirmBody}>
            Tags stay on your other prompts. This <strong>can’t be undone</strong>.
          </p>
          <label className={styles.confirmLabel} htmlFor="del-confirm">
            Type <strong>delete</strong> to confirm
          </label>
          <input
            id="del-confirm"
            className={styles.confirmInput}
            value={delText}
            autoComplete="off"
            autoFocus
            placeholder="delete"
            onChange={(e) => setDelText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && canDelete) {
                e.preventDefault();
                void runDelete();
              }
            }}
          />
          <div className={styles.confirmActions}>
            <button className={styles.ghost} onClick={() => setConfirmDel(false)}>
              Cancel
            </button>
            <button className={styles.delConfirm} disabled={!canDelete} onClick={runDelete}>
              Delete prompt
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
