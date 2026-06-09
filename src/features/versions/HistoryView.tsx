import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { Prompt, PromptVersion } from "../prompts/types";
import { getPrompt, listVersions, restoreVersion, setVersionWorked } from "../prompts/api";
import { diffWords } from "../../shared/lib/diff";
import { relativeTime } from "../../shared/lib/format";
import { useToast } from "../../shared/ui/Toast";
import { BackIcon, StarIcon } from "../../shared/ui/icons";
import { Modal } from "../../shared/ui/Modal";
import styles from "./HistoryView.module.css";

type Load = "loading" | "ready" | "error" | "missing";

export function HistoryView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [load, setLoad] = useState<Load>("loading");
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [versions, setVersions] = useState<PromptVersion[]>([]);
  const [aId, setAId] = useState<string | null>(null);
  const [bId, setBId] = useState<string | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<PromptVersion | null>(null);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    setLoad("loading");
    Promise.all([getPrompt(id), listVersions(id)])
      .then(([p, v]) => {
        if (!alive) return;
        setPrompt(p);
        setVersions(v);
        if (v.length >= 2) {
          setBId(v[0].id);
          setAId(v[1].id);
        } else if (v.length === 1) {
          setBId(v[0].id);
        }
        setLoad("ready");
      })
      .catch((e) => {
        if (!alive) return;
        setLoad(e?.code === "PGRST116" ? "missing" : "error");
      });
    return () => {
      alive = false;
    };
  }, [id]);

  const a = versions.find((v) => v.id === aId);
  const b = versions.find((v) => v.id === bId);
  const ops = a && b ? diffWords(a.body, b.body) : null;

  // Keyboard navigation: ↑/↓ move the compared version (B); ⇧+↑/↓ move the
  // baseline (A). Mirrors the arrow/enter model used in search.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (versions.length < 2) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const dir = e.key === "ArrowDown" ? 1 : -1;
      const move = (cur: string | null) => {
        const idx = versions.findIndex((v) => v.id === cur);
        const next = Math.max(0, Math.min(versions.length - 1, (idx < 0 ? 0 : idx) + dir));
        return versions[next].id;
      };
      if (e.shiftKey) setAId((cur) => move(cur));
      else setBId((cur) => move(cur));
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [versions]);

  async function toggleWorked(v: PromptVersion) {
    const next = !v.worked;
    setVersions((prev) => prev.map((x) => (x.id === v.id ? { ...x, worked: next } : x)));
    try {
      await setVersionWorked(v.id, next);
    } catch {
      setVersions((prev) => prev.map((x) => (x.id === v.id ? { ...x, worked: !next } : x)));
      toast("Couldn't update", "error");
    }
  }

  async function doRestore() {
    if (!prompt || !restoreTarget) return;
    try {
      await restoreVersion(prompt, restoreTarget);
      toast("Version restored");
      navigate(`/?sel=${prompt.id}`);
    } catch {
      toast("Restore failed", "error");
    } finally {
      setRestoreTarget(null);
    }
  }

  return (
    <div className={styles.view}>
      <header className={styles.topbar}>
        <button className={styles.back} onClick={() => navigate(`/?sel=${id}`)}>
          <BackIcon />
          Back
        </button>
        <div className={styles.crumb}>
          <span className={styles.crumbLabel}>History</span>
          {prompt && <span className={styles.crumbTitle}>{prompt.title}</span>}
        </div>
      </header>

      {load === "loading" && <div className={styles.center}>Loading history…</div>}
      {load === "missing" && <div className={styles.center}>This prompt no longer exists.</div>}
      {load === "error" && <div className={styles.center}>Couldn’t load version history.</div>}

      {load === "ready" && versions.length <= 1 && (
        <div className={styles.center}>
          <p className={styles.emptyTitle}>No history yet</p>
          <p className={styles.emptyBody}>
            This is the original. Each time you edit the prompt body, a version is saved here so you
            can compare and restore.
          </p>
        </div>
      )}

      {load === "ready" && versions.length >= 2 && (
        <div className={styles.body}>
          <aside className={styles.timeline}>
            <div className={styles.timelineHead}>{versions.length} versions</div>
            <ol className={styles.list}>
              {versions.map((v, i) => {
                const isA = v.id === aId;
                const isB = v.id === bId;
                return (
                  <li key={v.id} className={styles.item}>
                    <div className={styles.itemMain}>
                      <span className={styles.vLabel}>
                        {i === 0 ? "Current" : `v${versions.length - i}`}
                      </span>
                      <button
                        className={`${styles.star} ${v.worked ? styles.starOn : ""}`}
                        onClick={() => toggleWorked(v)}
                        title={v.worked ? "Marked as the version that worked" : "Mark as worked"}
                        aria-pressed={v.worked}
                      >
                        <StarIcon width={14} height={14} />
                      </button>
                    </div>
                    <span className={styles.vTime}>{relativeTime(v.created_at)}</span>
                    <div className={styles.pickRow}>
                      <button
                        className={`${styles.pick} ${isA ? styles.pickA : ""}`}
                        onClick={() => setAId(v.id)}
                      >
                        A
                      </button>
                      <button
                        className={`${styles.pick} ${isB ? styles.pickB : ""}`}
                        onClick={() => setBId(v.id)}
                      >
                        B
                      </button>
                      {i !== 0 && (
                        <button className={styles.restore} onClick={() => setRestoreTarget(v)}>
                          Restore
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </aside>

          <section className={styles.diff}>
            <div className={styles.diffHead}>
              <span className={styles.tagA}>A {a ? relativeTime(a.created_at) : ""}</span>
              <span className={styles.arrow}>→</span>
              <span className={styles.tagB}>B {b ? relativeTime(b.created_at) : ""}</span>
            </div>
            {ops ? (
              <pre className={styles.diffBody}>
                {ops.map((op, i) =>
                  op.type === "eq" ? (
                    <span key={i}>{op.value}</span>
                  ) : op.type === "add" ? (
                    <ins key={i} className={styles.add}>
                      {op.value}
                    </ins>
                  ) : (
                    <del key={i} className={styles.del}>
                      {op.value}
                    </del>
                  ),
                )}
              </pre>
            ) : (
              <div className={styles.center}>Pick two versions to compare.</div>
            )}
          </section>
        </div>
      )}

      <Modal open={!!restoreTarget} onClose={() => setRestoreTarget(null)} title="Restore version">
        <div className={styles.confirm}>
          <h2 className={styles.confirmTitle}>Restore this version?</h2>
          <p className={styles.confirmBody}>
            The current prompt body will be replaced with this version. Nothing is lost — the current
            text is saved as a new version first.
          </p>
          <div className={styles.confirmActions}>
            <button className={styles.cancel} onClick={() => setRestoreTarget(null)}>
              Cancel
            </button>
            <button className={styles.restoreConfirm} onClick={doRestore}>
              Restore
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
