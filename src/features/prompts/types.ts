export interface Prompt {
  id: string;
  user_id: string;
  title: string;
  body: string;
  output_example: string;
  tags: string[];
  use_count: number;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PromptVersion {
  id: string;
  prompt_id: string;
  user_id: string;
  body: string;
  output_example: string;
  label: string | null;
  worked: boolean;
  created_at: string;
}

export type PromptDraft = Pick<Prompt, "title" | "body" | "output_example" | "tags">;
