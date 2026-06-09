import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { Prompt, PromptDraft } from "../prompts/types";
import {
  createPrompt,
  deletePrompt,
  fetchRecent,
  listVersions,
  recordUse,
  searchPrompts,
  updatePrompt,
} from "../prompts/api";
import { useDebounced } from "../../shared/hooks/useDebounced";
import { useMediaQuery, NARROW_QUERY } from "../../shared/hooks/useMediaQuery";
import { addSavedSearch } from "../../shared/lib/savedSearches";
import { ResultRow } from "./ResultRow";
import { CommandPalette } from "./CommandPalette";
import { PreviewPane } from "../prompts/PreviewPane";
import { PromptForm } from "../prompts/PromptForm";
import { Modal } from "../../shared/ui/Modal";
import { useToast } from "../../shared/ui/Toast";
import { copyText } from "../../shared/lib/clipboard";
import {
  SearchIcon,
  PlusIcon,
  BackIcon,
  BookmarkIcon,
  XIcon,
  CommandIcon,
} from "../../shared/ui/icons";
import { Logo } from "../../shared/ui/Logo";
import { Kbd } from "../../shared/ui/Kbd";
import styles from "./SearchWorkspace.module.css";

type Load = "idle" | "loading" | "ready" | "error";

export function SearchWorkspace() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const isNarrow = useMediaQuery(NARROW_QUERY);

  const q = params.get("q") ?? "";
  const sel = params.get("sel");
  const debouncedQ = useDebounced(q, 120);

  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [load, setLoad] = useState<Load>("idle");
  const [editing, setEditing] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [captureBusy, setCaptureBusy] = useState(false);
  const [versionCounts, setVersionCounts] = useState<Record<string, number>>({});
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [palette, setPalette] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const setQ = (value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set("q", value);
    else next.delete("q");
    setParams(next, { replace: true });
  };
  const select = useCallback(
    (id: string | null) => {
      const next = new URLSearchParams(params);
      if (id) next.set("sel", id);
      else next.delete("sel");
      setParams(next, { replace: true });
      setEditing(false);
    },
    [params, setParams],
  );

  const runSearch = useCallback(async (query: string) => {
    setLoad("loading");
    try {
      const rows = query.trim() ? await searchPrompts(query) : await fetchRecent();
      setPrompts(rows);
      setLoad("ready");
    } catch {
      setLoad("error");
    }
  }, []);

  useEffect(() => {
    runSearch(debouncedQ);
  }, [debouncedQ, runSearch]);

  // Tag facets derived from the current result set, ranked by frequency.
  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of prompts) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [prompts]);

  // Apply active tag filters on top of the search results.
  const visible = useMemo(
    () =>
      activeTags.length === 0
        ? prompts
        : prompts.filter((p) => activeTags.every((t) => p.tags.includes(t))),
    [prompts, activeTags],
  );

  // Drop tag filters that no longer exist in the result set.
  useEffect(() => {
    setActiveTags((tags) => {
      const present = tags.filter((t) => availableTags.some(([tag]) => tag === t));
      return present.length === tags.length ? tags : present;
    });
  }, [availableTags]);

  const selected = useMemo(() => visible.find((p) => p.id === sel) ?? null, [visible, sel]);

  // auto-select the top result when selection is empty or stale
  useEffect(() => {
    if (load !== "ready") return;
    if (visible.length === 0) {
      if (sel) select(null);
      return;
    }
    if (!sel || !visible.some((p) => p.id === sel)) {
      select(visible[0].id);
    }
  }, [load, visible, sel, select]);

  // fetch version count for selected
  useEffect(() => {
    if (!selected) return;
    if (versionCounts[selected.id] !== undefined) return;
    listVersions(selected.id)
      .then((v) => setVersionCounts((c) => ({ ...c, [selected.id]: v.length })))
      .catch(() => {});
  }, [selected, versionCounts]);

  const virtual = useVirtualizer({
    count: visible.length,
    getScrollElement: () => listRef.current,
    estimateSize: () => 92,
    overscan: 8,
  });

  const moveSelection = useCallback(
    (dir: 1 | -1) => {
      if (visible.length === 0) return;
      const idx = visible.findIndex((p) => p.id === sel);
      const next = Math.max(0, Math.min(visible.length - 1, (idx < 0 ? 0 : idx) + dir));
      select(visible[next].id);
      virtual.scrollToIndex(next, { align: "auto" });
    },
    [visible, sel, select, virtual],
  );

  const toggleTag = useCallback((tag: string) => {
    setActiveTags((tags) => (tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag]));
  }, []);

  const openPrompt = useCallback(
    (id: string) => {
      select(id);
      if (isNarrow) setDrawerOpen(true);
    },
    [select, isNarrow],
  );

  function saveCurrentSearch() {
    if (!q.trim() && activeTags.length === 0) return;
    addSavedSearch(q, activeTags);
    toast("Search saved");
  }

  // global keyboard
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA";

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c" && selected && !typing && !editing) {
        e.preventDefault();
        copyText(selected.body).then((ok) => {
          if (ok) {
            toast("Copied to clipboard");
            recordUse(selected.id).catch(() => {});
          } else toast("Couldn't access clipboard", "error");
        });
        return;
      }
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (capturing || editing || palette) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        moveSelection(1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        moveSelection(-1);
      } else if (e.key === "Enter" && isNarrow && selected && !typing) {
        e.preventDefault();
        setDrawerOpen(true);
      } else if (e.key === "Escape" && q && document.activeElement === searchRef.current) {
        setQ("");
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, capturing, editing, palette, isNarrow, q, moveSelection]);

  async function onCapture(draft: PromptDraft) {
    setCaptureBusy(true);
    try {
      const created = await createPrompt(draft);
      setCapturing(false);
      toast("Prompt saved");
      await runSearch(debouncedQ);
      select(created.id);
    } catch {
      toast("Couldn't save — try again", "error");
    } finally {
      setCaptureBusy(false);
    }
  }

  async function onSave(draft: PromptDraft) {
    if (!selected) return;
    const updated = await updatePrompt(selected.id, draft);
    setPrompts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setVersionCounts((c) => {
      const copy = { ...c };
      delete copy[updated.id];
      return copy;
    });
  }

  async function onDelete() {
    if (!selected) return;
    const id = selected.id;
    await deletePrompt(id);
    setPrompts((prev) => prev.filter((p) => p.id !== id));
    setDrawerOpen(false);
    select(null);
  }

  function onCopied() {
    if (!selected) return;
    setPrompts((prev) =>
      prev.map((p) => (p.id === selected.id ? { ...p, use_count: p.use_count + 1 } : p)),
    );
    recordUse(selected.id).catch(() => {});
  }

  const isSearching = q.trim().length > 0;
  const isFiltering = isSearching || activeTags.length > 0;

  const previewNode = selected ? (
    <PreviewPane
      key={selected.id}
      prompt={selected}
      editing={editing}
      onEdit={setEditing}
      onSave={onSave}
      onDelete={onDelete}
      onCopied={onCopied}
      versionCount={versionCounts[selected.id] ?? 0}
    />
  ) : null;

  return (
    <div className={styles.workspace}>
      <div className={styles.searchBar}>
        <SearchIcon className={styles.searchIcon} />
        <input
          ref={searchRef}
          className={styles.searchInput}
          placeholder="Search prompts by name, content, output, or tag…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
          aria-label="Search prompts"
        />
        {load === "ready" && (
          <span className={styles.count}>
            {isFiltering
              ? `${visible.length} ${visible.length === 1 ? "result" : "results"}`
              : prompts.length > 0
                ? "Recent"
                : ""}
          </span>
        )}
        {isFiltering && (
          <button className={styles.iconBtn} onClick={saveCurrentSearch} title="Save this search">
            <BookmarkIcon width={16} height={16} />
          </button>
        )}
        <button
          className={styles.iconBtn}
          onClick={() => setPalette(true)}
          title="Command palette (⌘K)"
          aria-label="Open command palette"
        >
          <CommandIcon width={16} height={16} />
        </button>
        <button className={styles.newBtn} onClick={() => setCapturing(true)}>
          <PlusIcon />
          <span className={styles.newLabel}>New</span>
        </button>
      </div>

      {availableTags.length > 0 && (
        <div className={styles.tagBar} role="group" aria-label="Filter by tag">
          {availableTags.slice(0, 12).map(([tag, n]) => (
            <button
              key={tag}
              className={`${styles.filterChip} ${activeTags.includes(tag) ? styles.filterChipOn : ""}`}
              onClick={() => toggleTag(tag)}
              aria-pressed={activeTags.includes(tag)}
            >
              {tag}
              <span className={styles.chipCount}>{n}</span>
            </button>
          ))}
          {activeTags.length > 0 && (
            <button className={styles.clearChips} onClick={() => setActiveTags([])}>
              <XIcon width={13} height={13} />
              Clear
            </button>
          )}
        </div>
      )}

      <div className={styles.body}>
        <div className={styles.results} ref={listRef} role="listbox" aria-label="Prompts">
          {load === "loading" && <SkeletonList />}
          {load === "error" && (
            <div className={styles.errorState} role="alert">
              <div className={styles.errorBar} />
              <p className={styles.stateTitle}>Couldn’t reach your vault</p>
              <p className={styles.stateBody}>
                The connection dropped. Your prompts are safe — this is just the fetch.
              </p>
              <button className={styles.retry} onClick={() => runSearch(debouncedQ)}>
                Retry
              </button>
            </div>
          )}
          {load === "ready" && visible.length > 0 && !isFiltering && (
            <div className={styles.listHeader}>Recent &amp; most used</div>
          )}
          {load === "ready" && visible.length === 0 && (
            <EmptyState
              searching={isSearching}
              filtering={activeTags.length > 0}
              query={q}
              onNew={() => setCapturing(true)}
              onClearTags={() => setActiveTags([])}
            />
          )}
          {load === "ready" && visible.length > 0 && (
            <div style={{ height: virtual.getTotalSize(), position: "relative" }}>
              {virtual.getVirtualItems().map((vi) => {
                const p = visible[vi.index];
                return (
                  <div
                    key={p.id}
                    data-index={vi.index}
                    ref={virtual.measureElement}
                    style={{ position: "absolute", top: 0, left: 0, width: "100%", transform: `translateY(${vi.start}px)` }}
                  >
                    <ResultRow prompt={p} active={p.id === sel} onSelect={() => openPrompt(p.id)} />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {!isNarrow && (
          <div className={styles.preview}>
            {previewNode ??
              (load === "ready" && visible.length > 0 ? (
                <div className={styles.previewEmpty}>Select a prompt to preview</div>
              ) : null)}
          </div>
        )}
      </div>

      {/* Mobile: preview as a full-screen drawer */}
      {isNarrow && drawerOpen && selected && (
        <div className={styles.drawer}>
          <div className={styles.drawerBar}>
            <button className={styles.drawerBack} onClick={() => setDrawerOpen(false)}>
              <BackIcon width={18} height={18} />
              Results
            </button>
          </div>
          <div className={styles.drawerBody}>{previewNode}</div>
        </div>
      )}

      <CommandPalette
        open={palette}
        onClose={() => setPalette(false)}
        onSelectPrompt={openPrompt}
        onNewPrompt={() => setCapturing(true)}
        onApplySaved={(query, tags) => {
          setQ(query);
          setActiveTags(tags);
        }}
      />

      <Modal open={capturing} onClose={() => setCapturing(false)} title="New prompt">
        <PromptForm
          initial={isSearching ? { title: q } : undefined}
          submitLabel="Save prompt"
          busy={captureBusy}
          onCancel={() => setCapturing(false)}
          onSubmit={onCapture}
        />
      </Modal>
    </div>
  );
}

function SkeletonList() {
  return (
    <div className={styles.skeletonWrap} aria-hidden>
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className={styles.skeletonRow}>
          <div className={styles.skHead}>
            <div className={styles.skTitle} />
            <div className={styles.skTime} />
          </div>
          <div className={styles.skLine} />
          <div className={styles.skLineShort} />
          <div className={styles.skTags}>
            <div className={styles.skTag} />
            <div className={styles.skTag} />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({
  searching,
  filtering,
  query,
  onNew,
  onClearTags,
}: {
  searching: boolean;
  filtering: boolean;
  query: string;
  onNew: () => void;
  onClearTags: () => void;
}) {
  if (searching || filtering) {
    return (
      <div className={styles.state}>
        <p className={styles.stateTitle}>
          {searching ? `Nothing matches “${query}”` : "No prompts with those tags"}
        </p>
        <p className={styles.stateBody}>
          {filtering
            ? "Try removing a tag filter, or widen your search."
            : "Try fewer words, a tag, or save this as a new prompt."}
        </p>
        <div className={styles.stateActions}>
          {filtering && (
            <button className={styles.ghostBtn} onClick={onClearTags}>
              Clear tag filters
            </button>
          )}
          {searching && (
            <button className={styles.retry} onClick={onNew}>
              Create “{query.slice(0, 24)}”
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className={styles.state}>
      <div className={styles.emptyMark}>
        <Logo size={56} />
      </div>
      <p className={styles.stateTitle}>Your vault is empty</p>
      <p className={styles.stateBody}>
        Prault is built around one fast loop. Save a prompt once, then never rewrite it again.
      </p>
      <ol className={styles.loop}>
        <li>
          <strong>Search</strong> by name, content, output, or tag.
        </li>
        <li>
          <strong>Recognize</strong> the right one from its saved output example.
        </li>
        <li>
          <strong>Copy</strong> it out into your AI tool in one keystroke.
        </li>
        <li>
          <strong>Restore</strong> an earlier version any time from history.
        </li>
      </ol>
      <button className={styles.retry} onClick={onNew}>
        <PlusIcon /> Capture your first prompt
      </button>
      <p className={styles.kbdHint}>
        Tip: press <Kbd>⌘K</Kbd> for the command palette, <Kbd>/</Kbd> to search.
      </p>
    </div>
  );
}
