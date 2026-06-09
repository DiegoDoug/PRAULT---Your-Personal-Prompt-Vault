import type { FastifyInstance } from "fastify";
import { query } from "../db.js";
import { importBody } from "../schemas.js";
import type { Prompt } from "../types.js";

export async function dataRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  // Export the whole vault as portable JSON (round-trips with import).
  app.get("/api/export", async (req) => {
    const prompts = await query(
      `select title, body, output_example, tags, use_count, created_at, updated_at
       from prault_prompts where user_id = $1 order by updated_at desc`,
      [req.user.sub],
    );
    return { exported_at: new Date().toISOString(), version: 1, prompts };
  });

  // Import prompts with conflict handling by title.
  app.post("/api/import", async (req, reply) => {
    const parsed = importBody.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "That doesn't look like a Prault export file." });
    }
    const { mode, prompts } = parsed.data;
    let imported = 0;
    let skipped = 0;
    let overwritten = 0;

    for (const p of prompts) {
      const existing = await query<Pick<Prompt, "id">>(
        `select id from prault_prompts where user_id = $1 and title = $2 limit 1`,
        [req.user.sub, p.title],
      );
      if (existing.length > 0 && mode === "skip") {
        skipped++;
        continue;
      }
      if (existing.length > 0 && mode === "overwrite") {
        await query(
          `update prault_prompts set body = $1, output_example = $2, tags = $3
           where id = $4 and user_id = $5`,
          [p.body, p.output_example, p.tags, existing[0].id, req.user.sub],
        );
        overwritten++;
        continue;
      }
      // "duplicate" mode, or no existing match: always insert.
      await query(
        `insert into prault_prompts (user_id, title, body, output_example, tags)
         values ($1, $2, $3, $4, $5)`,
        [req.user.sub, p.title, p.body, p.output_example, p.tags],
      );
      imported++;
    }
    return reply.send({ imported, skipped, overwritten });
  });
}
