import { Modal } from "./Modal";
import styles from "./ShortcutHelp.module.css";

const MOD = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform) ? "⌘" : "Ctrl";

const GROUPS: { title: string; rows: { keys: string[]; label: string }[] }[] = [
  {
    title: "Find & navigate",
    rows: [
      { keys: [MOD, "K"], label: "Open the command palette" },
      { keys: ["/"], label: "Jump to search" },
      { keys: ["↑", "↓"], label: "Move between results" },
      { keys: ["Enter"], label: "Open the highlighted prompt" },
      { keys: ["Esc"], label: "Clear search · close dialogs" },
    ],
  },
  {
    title: "Work with a prompt",
    rows: [
      { keys: [MOD, "C"], label: "Copy the selected prompt" },
      { keys: ["?"], label: "Show this shortcut help" },
    ],
  },
  {
    title: "Version history",
    rows: [
      { keys: ["↑", "↓"], label: "Change the compared version (B)" },
      { keys: ["⇧", "↑", "↓"], label: "Change the baseline version (A)" },
    ],
  },
];

export function ShortcutHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts">
      <div className={styles.sheet}>
        <h2 className={styles.title}>Keyboard shortcuts</h2>
        <div className={styles.groups}>
          {GROUPS.map((g) => (
            <section key={g.title} className={styles.group}>
              <h3 className={styles.groupTitle}>{g.title}</h3>
              <ul className={styles.rows}>
                {g.rows.map((r) => (
                  <li key={r.label} className={styles.row}>
                    <span className={styles.label}>{r.label}</span>
                    <span className={styles.keys}>
                      {r.keys.map((k, i) => (
                        <kbd key={i} className={styles.kbd}>
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <button className={styles.done} onClick={onClose}>
          Got it
        </button>
      </div>
    </Modal>
  );
}
