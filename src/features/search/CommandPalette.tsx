import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { fetchRecent, searchPrompts } from "../prompts/api";
import type { Prompt } from "../prompts/types";
import { useDebounced } from "../../shared/hooks/useDebounced";
import {
  BookmarkIcon,
  PlusIcon,
  ReturnIcon,
  SearchIcon,
  SettingsIcon,
} from "../../shared/ui/icons";
import {
  loadSavedSearches,
  removeSavedSearch,
  type SavedSearch,
} from "../../shared/lib/savedSearches";
import { outputSnippet } from "../../shared/lib/format";
import styles from "./CommandPalette.module.css";

interface Props {
  open: boolean;
  onClose: () => void;
  onSelectPrompt: (id: string) => void;
  onNewPrompt: () => void;
  onApplySaved: (query: string, tags: string[]) => void;
}

interface Item {
  key: string;
  label: string;
  sub?: string;
  icon: ReactNode;
  run: () => void;
  onRemove?: () => void;
}

export function CommandPalette({ open, onClose, onSelectPrompt, onNewPrompt, onApplySaved }: Props) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const debouncedQ = useDebounced(q, 100);
  const [results, setResults] = useState<Prompt[]>([]);
  const [saved, setSaved] = useState<SavedSearch[]>([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Reset + load when opened.
  useEffect(() => {
    if (!open) return;
    setQ("");
    setActive(0);
    setSaved(loadSavedSearches());
    const t = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open]);

  // Fetch prompt results for the current query.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const run = debouncedQ.trim() ? searchPrompts(debouncedQ) : fetchRecent();
    run
      .then((rows) => {
        if (alive) setResults(rows.slice(0, 6));
      })
      .catch(() => {
        if (alive) setResults([]);
      });
    return () => {
      alive = false;
    };
  }, [open, debouncedQ]);

  const close = useCallback(() => {
    onClose();
  }, [onClose]);

  // Build the flat, ordered item list (actions → saved → prompts).
  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    const ql = q.trim().toLowerCase();
    const matches = (text: string) => !ql || text.toLowerCase().includes(ql);

    const actions: Item[] = [
      {
        key: "new",
        label: "New prompt",
        sub: "Capture a prompt",
        icon: <PlusIcon width={16} height={16} />,
        run: () => {
          close();
          onNewPrompt();
        },
      },
      {
        key: "settings",
        label: "Go to settings",
        sub: "Tags, account, import / export",
        icon: <SettingsIcon width={16} height={16} />,
        run: () => {
          close();
          navigate("/settings");
        },
      },
    ];
    for (const a of actions) if (matches(a.label)) out.push(a);

    for (const s of saved) {
      if (!matches(s.label)) continue;
      out.push({
        key: `saved-${s.id}`,
        label: s.label,
        sub: "Saved search",
        icon: <BookmarkIcon width={16} height={16} />,
        run: () => {
          close();
          onApplySaved(s.query, s.tags);
        },
        onRemove: () => setSaved(removeSavedSearch(s.id)),
      });
    }

    for (const p of results) {
      out.push({
        key: `prompt-${p.id}`,
        label: p.title,
        sub: outputSnippet(p.output_example, 1, 60) || p.body.slice(0, 60),
        icon: <SearchIcon width={16} height={16} />,
        run: () => {
          close();
          onSelectPrompt(p.id);
        },
      });
    }
    return out;
  }, [q, saved, results, close, navigate, onNewPrompt, onApplySaved, onSelectPrompt]);

  // Keep active index in range and scrolled into view.
  useEffect(() => {
    setActive((a) => Math.min(a, Math.max(0, items.length - 1)));
  }, [items.length]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[active]?.run();
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }

  return (
    <div className={styles.overlay} onMouseDown={close}>
      <div
        className={styles.palette}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={styles.inputRow}>
          <SearchIcon className={styles.searchIcon} />
          <input
            ref={inputRef}
            className={styles.input}
            placeholder="Search prompts or run a command…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            aria-label="Command palette search"
            aria-activedescendant={items[active] ? `cmd-${active}` : undefined}
          />
        </div>

        <div className={styles.list} ref={listRef} role="listbox">
          {items.length === 0 ? (
            <div className={styles.empty}>No matches. Press Enter on “New prompt” to capture one.</div>
          ) : (
            items.map((it, i) => (
              <div
                key={it.key}
                id={`cmd-${i}`}
                data-idx={i}
                role="option"
                aria-selected={i === active}
                className={`${styles.item} ${i === active ? styles.itemActive : ""}`}
                onMouseEnter={() => setActive(i)}
                onClick={it.run}
              >
                <span className={styles.itemIcon}>{it.icon}</span>
                <span className={styles.itemText}>
                  <span className={styles.itemLabel}>{it.label}</span>
                  {it.sub && <span className={styles.itemSub}>{it.sub}</span>}
                </span>
                {it.onRemove && (
                  <button
                    className={styles.removeBtn}
                    aria-label={`Remove saved search ${it.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      it.onRemove?.();
                    }}
                  >
                    Remove
                  </button>
                )}
                {i === active && !it.onRemove && (
                  <ReturnIcon className={styles.enterHint} width={14} height={14} />
                )}
              </div>
            ))
          )}
        </div>

        <div className={styles.footer}>
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> to navigate
          </span>
          <span>
            <kbd>↵</kbd> to open
          </span>
          <span>
            <kbd>esc</kbd> to close
          </span>
        </div>
      </div>
    </div>
  );
}
