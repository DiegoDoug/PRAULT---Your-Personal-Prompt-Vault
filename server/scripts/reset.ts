// Drops all Prault tables and re-runs migrations. Destroys all data.
// Guarded so it cannot run against NODE_ENV=production without ALLOW_RESET=1.
import { pool, query } from "../src/db.js";
import { migrate } from "./migrate.js";

async function reset() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_RESET !== "1") {
    throw new Error("Refusing to reset in production. Set ALLOW_RESET=1 to override.");
  }
  console.log("Dropping tables…");
  await query(`drop table if exists prault_prompt_versions cascade`);
  await query(`drop table if exists prault_prompts cascade`);
  await query(`drop table if exists users cascade`);
  await query(`drop table if exists schema_migrations cascade`);
  await query(`drop function if exists prault_prompts_fts_update cascade`);
  await migrate();
  console.log("Reset complete.");
}

reset()
  .then(() => pool.end())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
