import styles from "./Tag.module.css";

// Read-only tag pill. `tone="quiet"` recedes in dense lists; "accent" for detail context.
export function Tag({ label, tone = "quiet" }: { label: string; tone?: "quiet" | "accent" }) {
  return <span className={`${styles.tag} ${tone === "accent" ? styles.accent : ""}`}>{label}</span>;
}
