import { request } from "../../shared/lib/api";

export interface TagStat {
  tag: string;
  count: number;
}

export async function tagStats(): Promise<TagStat[]> {
  return request<TagStat[]>(`/tags`);
}

// rename `from` -> `to` across all prompts (merges if `to` already present)
export async function renameTag(from: string, to: string): Promise<void> {
  await request<void>(`/tags/rename`, { method: "POST", body: { from, to } });
}

export async function deleteTag(tag: string): Promise<void> {
  await request<void>(`/tags/delete`, { method: "POST", body: { tag } });
}

export interface ExportFile {
  exported_at: string;
  version: number;
  prompts: {
    title: string;
    body: string;
    output_example: string;
    tags: string[];
    use_count?: number;
    created_at?: string;
    updated_at?: string;
  }[];
}

export async function exportVault(): Promise<string> {
  const data = await request<ExportFile>(`/export`);
  return JSON.stringify(data, null, 2);
}

export type ImportMode = "skip" | "overwrite" | "duplicate";

export interface ImportResult {
  imported: number;
  skipped: number;
  overwritten: number;
}

export async function importVault(
  prompts: ExportFile["prompts"],
  mode: ImportMode,
): Promise<ImportResult> {
  return request<ImportResult>(`/import`, { method: "POST", body: { mode, prompts } });
}
