import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import {
  deleteTag,
  exportVault,
  importVault,
  renameTag,
  tagStats,
  type ExportFile,
  type ImportMode,
  type TagStat,
} from "../tags/api";
import { useToast } from "../../shared/ui/Toast";
import { BackIcon, ExportIcon, ImportIcon } from "../../shared/ui/icons";
import { Modal } from "../../shared/ui/Modal";
import styles from "./SettingsView.module.css";

type Load = "loading" | "ready" | "error";

interface PendingImport {
  fileName: string;
  prompts: ExportFile["prompts"];
}

// Validate a parsed export file and normalise its prompts.
function parseImport(raw: unknown): ExportFile["prompts"] {
  const obj = raw as { prompts?: unknown };
  if (!obj || !Array.isArray(obj.prompts)) {
    throw new Error("Missing a 'prompts' array — is this a Prault export?");
  }
  return obj.prompts.map((p) => {
    const item = p as Record<string, unknown>;
    if (typeof item.title !== "string" || typeof item.body !== "string") {
      throw new Error("One or more prompts is missing a title or body.");
    }
    return {
      title: item.title,
      body: item.body,
      output_example: typeof item.output_example === "string" ? item.output_example : "",
      tags: Array.isArray(item.tags) ? item.tags.filter((t): t is string => typeof t === "string") : [],
    };
  });
}

export function SettingsView() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [load, setLoad] = useState<Load>("loading");
  const [tags, setTags] = useState<TagStat[]>([]);
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [exporting, setExporting] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<TagStat | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("skip");
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function refresh() {
    setLoad("loading");
    try {
      setTags(await tagStats());
      setLoad("ready");
    } catch {
      setLoad("error");
    }
  }
  useEffect(() => {
    refresh();
  }, []);

  async function commitRename(from: string) {
    if (draft.trim() && draft.trim() !== from) {
      try {
        await renameTag(from, draft);
        toast("Tag updated");
        await refresh();
      } catch {
        toast("Couldn't rename tag", "error");
      }
    }
    setEditingTag(null);
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    const tag = removeTarget.tag;
    try {
      await deleteTag(tag);
      toast(`Removed tag “${tag}”`);
      await refresh();
    } catch {
      toast("Couldn't remove tag", "error");
    } finally {
      setRemoveTarget(null);
    }
  }

  async function doExport() {
    setExporting(true);
    try {
      const json = await exportVault();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `prault-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast("Vault exported");
    } catch {
      toast("Export failed", "error");
    } finally {
      setExporting(false);
    }
  }

  async function onFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;
    try {
      const text = await file.text();
      const prompts = parseImport(JSON.parse(text));
      if (prompts.length === 0) {
        toast("That file has no prompts to import", "error");
        return;
      }
      setImportMode("skip");
      setPendingImport({ fileName: file.name, prompts });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Couldn't read that file", "error");
    }
  }

  async function runImport() {
    if (!pendingImport) return;
    setImporting(true);
    try {
      const r = await importVault(pendingImport.prompts, importMode);
      toast(`Imported ${r.imported} · ${r.overwritten} updated · ${r.skipped} skipped`);
      setPendingImport(null);
      await refresh();
    } catch {
      toast("Import failed — please try again", "error");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className={styles.view}>
      <header className={styles.topbar}>
        <button className={styles.back} onClick={() => navigate("/")}>
          <BackIcon />
          Back
        </button>
        <span className={styles.crumbLabel}>Settings</span>
      </header>

      <div className={styles.scroll}>
        <section className={styles.section}>
          <h2 className={styles.h2}>Account</h2>
          <div className={styles.row}>
            <div>
              <div className={styles.rowLabel}>Signed in as</div>
              <div className={styles.rowValue}>{user?.email}</div>
            </div>
            <button
              className={styles.danger}
              onClick={() => {
                signOut();
                navigate("/login");
              }}
            >
              Sign out
            </button>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.h2}>Tags</h2>
          <p className={styles.sub}>
            Click a tag to rename it — renaming to a name that already exists{" "}
            <strong>merges</strong> the two. Removing a tag only strips it from your prompts; the
            prompts themselves stay.
          </p>

          {load === "loading" && <div className={styles.muted}>Loading tags…</div>}
          {load === "error" && <div className={styles.muted}>Couldn’t load tags.</div>}
          {load === "ready" && tags.length === 0 && (
            <div className={styles.muted}>No tags yet. Add tags when you save prompts.</div>
          )}
          {load === "ready" && tags.length > 0 && (
            <ul className={styles.tagList}>
              {tags.map((t) => (
                <li key={t.tag} className={styles.tagRow}>
                  {editingTag === t.tag ? (
                    <input
                      className={styles.tagInput}
                      value={draft}
                      autoFocus
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => commitRename(t.tag)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename(t.tag);
                        if (e.key === "Escape") setEditingTag(null);
                      }}
                    />
                  ) : (
                    <button
                      className={styles.tagName}
                      onClick={() => {
                        setEditingTag(t.tag);
                        setDraft(t.tag);
                      }}
                    >
                      {t.tag}
                    </button>
                  )}
                  <span className={styles.tagCount}>{t.count}</span>
                  <button className={styles.tagDel} onClick={() => setRemoveTarget(t)}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={styles.section}>
          <h2 className={styles.h2}>Backup &amp; restore</h2>
          <p className={styles.sub}>
            Export is a full, portable copy of your vault. Import the same file back on any Prault
            instance to restore it.
          </p>
          <div className={styles.row}>
            <div>
              <div className={styles.rowLabel}>Export</div>
              <div className={styles.rowSub}>Download all prompts and output examples as JSON.</div>
            </div>
            <button className={styles.ghost} onClick={doExport} disabled={exporting}>
              <ExportIcon width={15} height={15} />
              {exporting ? "Exporting…" : "Export JSON"}
            </button>
          </div>
          <div className={styles.row}>
            <div>
              <div className={styles.rowLabel}>Import</div>
              <div className={styles.rowSub}>
                Restore from a Prault export. You choose how conflicts are handled.
              </div>
            </div>
            <button className={styles.ghost} onClick={() => fileRef.current?.click()}>
              <ImportIcon width={15} height={15} />
              Import JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={onFilePicked}
            />
          </div>
        </section>
      </div>

      <Modal
        open={!!pendingImport}
        onClose={() => !importing && setPendingImport(null)}
        title="Import prompts"
      >
        <div className={styles.confirm}>
          <h2 className={styles.confirmTitle}>Import {pendingImport?.prompts.length} prompts</h2>
          <p className={styles.confirmBody}>
            From <strong>{pendingImport?.fileName}</strong>. When a prompt with the same title
            already exists:
          </p>
          <div className={styles.modeList}>
            {(
              [
                ["skip", "Keep mine", "Leave existing prompts untouched; only add new titles."],
                ["overwrite", "Replace mine", "Update existing prompts with the imported content."],
                ["duplicate", "Keep both", "Always add as a new prompt, even on a title clash."],
              ] as [ImportMode, string, string][]
            ).map(([value, label, desc]) => (
              <label
                key={value}
                className={`${styles.mode} ${importMode === value ? styles.modeOn : ""}`}
              >
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === value}
                  onChange={() => setImportMode(value)}
                />
                <span>
                  <span className={styles.modeLabel}>{label}</span>
                  <span className={styles.modeDesc}>{desc}</span>
                </span>
              </label>
            ))}
          </div>
          <div className={styles.confirmActions}>
            <button
              className={styles.cancel}
              onClick={() => setPendingImport(null)}
              disabled={importing}
            >
              Cancel
            </button>
            <button className={styles.importConfirm} onClick={runImport} disabled={importing}>
              {importing ? "Importing…" : "Import"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={!!removeTarget} onClose={() => setRemoveTarget(null)} title="Remove tag">
        <div className={styles.confirm}>
          <h2 className={styles.confirmTitle}>Remove “{removeTarget?.tag}”?</h2>
          <p className={styles.confirmBody}>
            This strips the tag from{" "}
            <strong>
              {removeTarget?.count} {removeTarget?.count === 1 ? "prompt" : "prompts"}
            </strong>
            . The prompts themselves are kept — only the tag is removed.
          </p>
          <div className={styles.confirmActions}>
            <button className={styles.cancel} onClick={() => setRemoveTarget(null)}>
              Cancel
            </button>
            <button className={styles.removeConfirm} onClick={confirmRemove}>
              Remove tag
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
