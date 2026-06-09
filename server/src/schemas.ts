import { z } from "zod";

export const credentials = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export const promptDraft = z.object({
  title: z.string().max(300).default("Untitled"),
  body: z.string().default(""),
  output_example: z.string().default(""),
  tags: z.array(z.string().trim().min(1).max(60)).max(50).default([]),
});
export type PromptDraft = z.infer<typeof promptDraft>;

export const renameTagBody = z.object({
  from: z.string().min(1),
  to: z.string().min(1).max(60),
});

export const deleteTagBody = z.object({ tag: z.string().min(1) });

export const restoreBody = z.object({ versionId: z.string().uuid() });

export const versionPatch = z.object({ worked: z.boolean() });

export const importBody = z.object({
  mode: z.enum(["skip", "overwrite", "duplicate"]).default("skip"),
  prompts: z
    .array(
      z.object({
        title: z.string().max(300).default("Untitled"),
        body: z.string().default(""),
        output_example: z.string().default(""),
        tags: z.array(z.string()).default([]),
      }),
    )
    .max(5000),
});
