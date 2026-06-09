import type { FastifyInstance } from "fastify";
import { one, query } from "../db.js";
import { promptDraft, restoreBody, versionPatch } from "../schemas.js";
import type { Prompt, PromptVersion } from "../types.js";

const COLS =
  "id, user_id, title, body, output_example, tags, use_count, last_used_at, created_at, updated_at";

async function snapshotVersion(p: Prompt): Promise<void> {
  await query(
    `insert into prault_prompt_versions (prompt_id, user_id, body, output_example)
     values ($1, $2, $3, $4)`,
    [p.id, p.user_id, p.body, p.output_example],
  );
}

export async function promptRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  // Ranked full-text search, scoped to the signed-in user.
  app.get("/api/prompts/search", async (req) => {
    const q = String((req.query as { q?: string }).q ?? "").trim();
    return query<Prompt>(
      `select ${COLS} from prault_prompts
       where user_id = $1
         and ($2 = ''
              or fts @@ websearch_to_tsquery('english', $2)
              or title ilike '%' || $2 || '%')
       order by
         case when $2 = '' then 0
              else ts_rank(fts, websearch_to_tsquery('english', $2)) end desc,
         updated_at desc
       limit 200`,
      [req.user.sub, q],
    );
  });

  app.get("/api/prompts/recent", async (req) => {
    return query<Prompt>(
      `select ${COLS} from prault_prompts
       where user_id = $1 order by updated_at desc limit 50`,
      [req.user.sub],
    );
  });

  app.get("/api/prompts/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const p = await one<Prompt>(
      `select ${COLS} from prault_prompts where id = $1 and user_id = $2`,
      [id, req.user.sub],
    );
    if (!p) return reply.code(404).send({ error: "Prompt not found." });
    return p;
  });

  app.post("/api/prompts", async (req, reply) => {
    const parsed = promptDraft.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.issues[0].message });
    const d = parsed.data;
    const created = await one<Prompt>(
      `insert into prault_prompts (user_id, title, body, output_example, tags)
       values ($1, $2, $3, $4, $5) returning ${COLS}`,
      [req.user.sub, d.title, d.body, d.output_example, d.tags],
    );
    await snapshotVersion(created!);
    return reply.code(201).send(created);
  });

  // Save edits. Archives a new version when the body changes.
  app.patch("/api/prompts/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = promptDraft.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.issues[0].message });
    const prev = await one<Prompt>(
      `select ${COLS} from prault_prompts where id = $1 and user_id = $2`,
      [id, req.user.sub],
    );
    if (!prev) return reply.code(404).send({ error: "Prompt not found." });
    const d = parsed.data;
    const next = await one<Prompt>(
      `update prault_prompts set title = $1, body = $2, output_example = $3, tags = $4
       where id = $5 and user_id = $6 returning ${COLS}`,
      [d.title, d.body, d.output_example, d.tags, id, req.user.sub],
    );
    if (prev.body !== next!.body) await snapshotVersion(next!);
    return next;
  });

  app.delete("/api/prompts/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const rows = await query(
      `delete from prault_prompts where id = $1 and user_id = $2 returning id`,
      [id, req.user.sub],
    );
    if (rows.length === 0) return reply.code(404).send({ error: "Prompt not found." });
    return reply.code(204).send();
  });

  // Record a copy/use. Note: the FTS trigger also bumps updated_at.
  app.post("/api/prompts/:id/use", async (req, reply) => {
    const { id } = req.params as { id: string };
    await query(
      `update prault_prompts set use_count = use_count + 1, last_used_at = now()
       where id = $1 and user_id = $2`,
      [id, req.user.sub],
    );
    return reply.code(204).send();
  });

  app.get("/api/prompts/:id/versions", async (req) => {
    const { id } = req.params as { id: string };
    return query<PromptVersion>(
      `select * from prault_prompt_versions
       where prompt_id = $1 and user_id = $2 order by created_at desc`,
      [id, req.user.sub],
    );
  });

  app.patch("/api/versions/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = versionPatch.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid request." });
    const rows = await query(
      `update prault_prompt_versions set worked = $1
       where id = $2 and user_id = $3 returning id`,
      [parsed.data.worked, id, req.user.sub],
    );
    if (rows.length === 0) return reply.code(404).send({ error: "Version not found." });
    return reply.code(204).send();
  });

  // Restore = write the version body back onto the prompt (non-destructive:
  // the current body is snapshotted first via the body-changed check).
  app.post("/api/prompts/:id/restore", async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = restoreBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid request." });
    const prev = await one<Prompt>(
      `select ${COLS} from prault_prompts where id = $1 and user_id = $2`,
      [id, req.user.sub],
    );
    if (!prev) return reply.code(404).send({ error: "Prompt not found." });
    const version = await one<PromptVersion>(
      `select * from prault_prompt_versions where id = $1 and prompt_id = $2 and user_id = $3`,
      [parsed.data.versionId, id, req.user.sub],
    );
    if (!version) return reply.code(404).send({ error: "Version not found." });
    const next = await one<Prompt>(
      `update prault_prompts set body = $1, output_example = $2
       where id = $3 and user_id = $4 returning ${COLS}`,
      [version.body, version.output_example, id, req.user.sub],
    );
    if (prev.body !== next!.body) await snapshotVersion(next!);
    return next;
  });
}
