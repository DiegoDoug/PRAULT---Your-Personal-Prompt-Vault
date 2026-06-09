import { request } from "../../shared/lib/api";
import type { Prompt, PromptDraft, PromptVersion } from "./types";

export async function searchPrompts(q: string): Promise<Prompt[]> {
  return request<Prompt[]>(`/prompts/search?q=${encodeURIComponent(q)}`);
}

export async function fetchRecent(): Promise<Prompt[]> {
  return request<Prompt[]>(`/prompts/recent`);
}

export async function getPrompt(id: string): Promise<Prompt> {
  return request<Prompt>(`/prompts/${id}`);
}

export async function createPrompt(draft: PromptDraft): Promise<Prompt> {
  return request<Prompt>(`/prompts`, { method: "POST", body: draft });
}

// Save edits. The server archives a new version automatically when the body changes.
export async function updatePrompt(id: string, draft: PromptDraft): Promise<Prompt> {
  return request<Prompt>(`/prompts/${id}`, { method: "PATCH", body: draft });
}

export async function deletePrompt(id: string): Promise<void> {
  await request<void>(`/prompts/${id}`, { method: "DELETE" });
}

export async function recordUse(id: string): Promise<void> {
  await request<void>(`/prompts/${id}/use`, { method: "POST" });
}

export async function listVersions(promptId: string): Promise<PromptVersion[]> {
  return request<PromptVersion[]>(`/prompts/${promptId}/versions`);
}

export async function setVersionWorked(versionId: string, worked: boolean): Promise<void> {
  await request<void>(`/versions/${versionId}`, { method: "PATCH", body: { worked } });
}

// Restore = write the version body back onto the prompt (non-destructive; the
// server snapshots the current body first).
export async function restoreVersion(prompt: Prompt, version: PromptVersion): Promise<Prompt> {
  return request<Prompt>(`/prompts/${prompt.id}/restore`, {
    method: "POST",
    body: { versionId: version.id },
  });
}
