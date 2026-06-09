// Saved searches persisted in localStorage (query + active tag filters).
// Kept client-side and per-device by design — they're a convenience, not data.
const KEY = "prault_saved_searches";

export interface SavedSearch {
  id: string;
  label: string;
  query: string;
  tags: string[];
}

export function loadSavedSearches(): SavedSearch[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedSearch[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persist(list: SavedSearch[]): void {
  localStorage.setItem(KEY, JSON.stringify(list));
}

export function addSavedSearch(query: string, tags: string[]): SavedSearch[] {
  const label = buildLabel(query, tags);
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const list = loadSavedSearches();
  // Avoid exact duplicates.
  if (list.some((s) => s.query === query && sameTags(s.tags, tags))) return list;
  const next = [{ id, label, query, tags }, ...list].slice(0, 12);
  persist(next);
  return next;
}

export function removeSavedSearch(id: string): SavedSearch[] {
  const next = loadSavedSearches().filter((s) => s.id !== id);
  persist(next);
  return next;
}

function buildLabel(query: string, tags: string[]): string {
  const parts: string[] = [];
  if (query.trim()) parts.push(query.trim());
  if (tags.length) parts.push(tags.map((t) => `#${t}`).join(" "));
  return parts.join("  ") || "All prompts";
}

function sameTags(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((t) => set.has(t));
}
