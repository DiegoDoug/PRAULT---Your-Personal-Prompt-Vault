interface Props {
  size?: number;
  /** render just the glyph mark without the rounded accent tile */
  bare?: boolean;
}

// Prault mark: a stack of saved prompts with the top one "found" (pulled forward).
// Reads as a vault of layers + retrieval, not a borrowed keyboard glyph.
export function Logo({ size = 36, bare = false }: Props) {
  const inner = (
    <g
      stroke={bare ? "var(--accent-strong)" : "var(--accent-fg)"}
      strokeWidth="2"
      strokeLinecap="round"
      fill="none"
    >
      <path d="M7 9h7" opacity="0.45" />
      <path d="M7 12.5h5" opacity="0.45" />
      <rect x="10.5" y="13" width="11.5" height="9" rx="2.5" />
      <path d="M13.5 16.5h5.5" />
      <path d="M13.5 19h3.5" />
    </g>
  );

  if (bare) {
    return (
      <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden role="img">
        {inner}
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden role="img">
      <rect width="28" height="28" rx={size >= 40 ? 9 : 7} fill="var(--accent)" />
      {inner}
    </svg>
  );
}
