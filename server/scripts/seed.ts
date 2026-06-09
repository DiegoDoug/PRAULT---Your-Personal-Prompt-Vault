// Seeds a demo account with a few sample prompts so a fresh install isn't a
// blank screen. Idempotent: re-running won't duplicate the demo prompts.
import bcrypt from "bcryptjs";
import { one, pool, query } from "../src/db.js";
import { migrate } from "./migrate.js";

const DEMO_EMAIL = process.env.SEED_EMAIL ?? "demo@prault.app";
const DEMO_PASSWORD = process.env.SEED_PASSWORD ?? "prompt-vault-demo";

const SAMPLES = [
  {
    title: "Explain code like a senior reviewer",
    body: "You are a meticulous senior engineer. Review the following code. Point out bugs, edge cases, and naming issues, then suggest a cleaner version. Be specific and reference line numbers.\n\n```\n{{code}}\n```",
    output_example:
      "1. `parseConfig` swallows errors on L12 — a malformed file silently returns {}.\n2. Naming: `data2` (L20) hides intent; rename to `normalizedRows`.\n3. Suggested refactor: …",
    tags: ["coding", "review", "engineering"],
  },
  {
    title: "Turn rough notes into a crisp summary",
    body: "Summarize the notes below into 5 bullet points a busy executive can scan in 20 seconds. Lead with the decision or ask. No preamble.\n\nNotes:\n{{notes}}",
    output_example:
      "• Decision needed: approve Q3 budget by Friday.\n• Spend is 8% under plan YTD.\n• Risk: vendor contract renews in 3 weeks.\n• …",
    tags: ["writing", "summary"],
  },
  {
    title: "Brainstorm names with constraints",
    body: "Generate 15 product name ideas for {{product}}. Constraints: one or two words, easy to spell, no hyphens, .com plausibly available. Group them by vibe (playful / serious / abstract).",
    output_example:
      "Playful: Bloop, Tindr, Wobble\nSerious: Northwind, Ledgerline\nAbstract: Querо, Vael, Onyxa",
    tags: ["naming", "brainstorm", "marketing"],
  },
  {
    title: "Debug an error message",
    body: "I'm getting this error. Explain the most likely root cause in plain language, then give me the exact command or code change to fix it. Assume I'm competent but unfamiliar with this library.\n\nError:\n{{error}}",
    output_example:
      "Root cause: the connection pool is exhausted because connections aren't released on error paths.\nFix: wrap the query in try/finally and call `client.release()` …",
    tags: ["coding", "debugging"],
  },
];

async function seed() {
  await migrate();

  let user = await one<{ id: string }>(`select id from users where email = $1`, [DEMO_EMAIL]);
  if (!user) {
    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    user = await one<{ id: string }>(
      `insert into users (email, password_hash, display_name) values ($1, $2, $3) returning id`,
      [DEMO_EMAIL, hash, "Demo"],
    );
    console.log(`Created demo account: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  } else {
    console.log(`Demo account already exists: ${DEMO_EMAIL}`);
  }
  if (!user) throw new Error("Failed to create or load the demo account.");

  for (const s of SAMPLES) {
    const exists = await query(
      `select id from prault_prompts where user_id = $1 and title = $2 limit 1`,
      [user.id, s.title],
    );
    if (exists.length > 0) continue;
    const created = await one<{ id: string; body: string; output_example: string }>(
      `insert into prault_prompts (user_id, title, body, output_example, tags)
       values ($1, $2, $3, $4, $5) returning id, body, output_example`,
      [user.id, s.title, s.body, s.output_example, s.tags],
    );
    await query(
      `insert into prault_prompt_versions (prompt_id, user_id, body, output_example)
       values ($1, $2, $3, $4)`,
      [created!.id, user.id, created!.body, created!.output_example],
    );
  }
  console.log(`Seeded ${SAMPLES.length} sample prompts.`);
}

seed()
  .then(() => pool.end())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
