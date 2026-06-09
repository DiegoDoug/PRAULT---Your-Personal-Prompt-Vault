import type { ReactNode } from "react";
import styles from "./Kbd.module.css";

// `onAccent` for keycaps sitting on a filled accent button; default for standalone chips.
export function Kbd({ children, onAccent = false }: { children: ReactNode; onAccent?: boolean }) {
  return <kbd className={`${styles.kbd} ${onAccent ? styles.onAccent : ""}`}>{children}</kbd>;
}
