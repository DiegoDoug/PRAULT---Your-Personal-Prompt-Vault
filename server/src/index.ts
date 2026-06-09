import { buildApp } from "./app.js";
import { env } from "./env.js";
import { pool } from "./db.js";

const app = buildApp();

async function start() {
  try {
    await app.listen({ port: env.port, host: env.host });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  });
}

start();
