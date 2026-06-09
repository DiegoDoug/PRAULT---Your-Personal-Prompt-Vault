export function relativeTime(iso: string | null): string {
  if (!iso) return "never";
  const then = new Date(iso).getTime();
  const diff = Date.now() - then;
  const s = Math.floor(diff / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(mo / 12)}y ago`;
}

// Preserve the shape of the output (line breaks, leading structure) so code/JSON/
// markdown stays recognizable. Trims blank leading lines, caps line count and length.
export function outputSnippet(text: string, maxLines: number, maxChars: number): string {
  const lines = text.replace(/\r/g, "").split("\n");
  const out: string[] = [];
  let used = 0;
  for (const raw of lines) {
    if (out.length === 0 && raw.trim() === "") continue; // skip leading blanks
    const line = raw.length > maxChars ? raw.slice(0, maxChars) + "…" : raw;
    out.push(line);
    used += line.length;
    if (out.length >= maxLines || used >= maxChars * maxLines) break;
  }
  return out.join("\n").trimEnd();
}
