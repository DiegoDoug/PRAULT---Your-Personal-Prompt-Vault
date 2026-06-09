import type { FastifyInstance } from "fastify";
import bcrypt from "bcryptjs";
import { one, query } from "../db.js";
import { credentials } from "../schemas.js";
import type { User } from "../types.js";

const PUBLIC_USER = "id, email, display_name, created_at";

export async function authRoutes(app: FastifyInstance) {
  app.post("/api/auth/register", async (req, reply) => {
    const parsed = credentials.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0].message });
    }
    const email = parsed.data.email.toLowerCase();
    const existing = await one(`select id from users where email = $1`, [email]);
    if (existing) {
      return reply.code(409).send({ error: "An account with that email already exists." });
    }
    const hash = await bcrypt.hash(parsed.data.password, 10);
    const user = await one<User>(
      `insert into users (email, password_hash) values ($1, $2) returning ${PUBLIC_USER}`,
      [email, hash],
    );
    const token = app.jwt.sign({ sub: user!.id, email: user!.email });
    return reply.code(201).send({ token, user });
  });

  app.post("/api/auth/login", async (req, reply) => {
    const parsed = credentials.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Enter a valid email and password." });
    }
    const email = parsed.data.email.toLowerCase();
    const row = await one<User & { password_hash: string }>(
      `select id, email, display_name, created_at, password_hash from users where email = $1`,
      [email],
    );
    const ok = row && (await bcrypt.compare(parsed.data.password, row.password_hash));
    if (!ok) {
      return reply.code(401).send({ error: "Incorrect email or password." });
    }
    const token = app.jwt.sign({ sub: row.id, email: row.email });
    const { password_hash, ...user } = row;
    return reply.send({ token, user });
  });

  app.get("/api/auth/me", { preHandler: app.authenticate }, async (req, reply) => {
    const users = await query<User>(`select ${PUBLIC_USER} from users where id = $1`, [
      req.user.sub,
    ]);
    if (users.length === 0) return reply.code(401).send({ error: "Account not found." });
    return reply.send({ user: users[0] });
  });
}
