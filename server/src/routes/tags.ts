import type { FastifyInstance } from "fastify";
import { query } from "../db.js";
import { deleteTagBody, renameTagBody } from "../schemas.js";

interface TagStat {
  tag: string;
  count: number;
}

export async function tagRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/api/tags", async (req) => {
    const rows = await query<{ tag: string; count: string }>(
      `select unnest(tags) as tag, count(*)::int as count
       from prault_prompts where user_id = $1
       group by 1 order by count desc, tag asc`,
      [req.user.sub],
    );
    return rows.map((r): TagStat => ({ tag: r.tag, count: Number(r.count) }));
  });

  // Rename `from` -> `to` across all of the user's prompts (merges duplicates).
  app.post("/api/tags/rename", async (req, reply) => {
    const parsed = renameTagBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid request." });
    const from = parsed.data.from;
    const to = parsed.data.to.trim().toLowerCase().replace(/\s+/g, "-");
    if (!to || to === from) return reply.code(204).send();
    await query(
      `update prault_prompts
       set tags = (select array(select distinct unnest(array_replace(tags, $2, $3))))
       where user_id = $1 and $2 = any(tags)`,
      [req.user.sub, from, to],
    );
    return reply.code(204).send();
  });

  app.post("/api/tags/delete", async (req, reply) => {
    const parsed = deleteTagBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid request." });
    await query(
      `update prault_prompts set tags = array_remove(tags, $2)
       where user_id = $1 and $2 = any(tags)`,
      [req.user.sub, parsed.data.tag],
    );
    return reply.code(204).send();
  });
}
