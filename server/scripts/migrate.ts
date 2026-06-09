// Minimal forward-only migration runner. Applies every migrations/*.sql file
// (sorted by name) exactly once, tracked in the schema_migrations table.
import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "../src/db.js";

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");

export async function migrate(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(`
      create table if not exists schema_migrations (
        version text primary key,
        applied_at timestamptz not null default now()
      )`);

    const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
    const applied = new Set(
      (await client.query<{ version: string }>(`select version from schema_migrations`)).rows.map(
        (r) => r.version,
      ),
    );

    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = await readFile(join(migrationsDir, file), "utf8");
      console.log(`→ applying ${file}`);
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query(`insert into schema_migrations (version) values ($1)`, [file]);
        await client.query("commit");
      } catch (err) {
        await client.query("rollback");
        throw err;
      }
    }
    console.log(applied.size === files.length ? "Already up to date." : "Migrations complete.");
  } finally {
    client.release();
  }
}

// Run when invoked directly (tsx scripts/migrate.ts).
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("migrate.ts")) {
  migrate()
    .then(() => pool.end())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
