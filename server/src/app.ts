import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import { env } from "./env.js";
import { authRoutes } from "./routes/auth.js";
import { promptRoutes } from "./routes/prompts.js";
import { tagRoutes } from "./routes/tags.js";
import { dataRoutes } from "./routes/data.js";
import "./types.js";

export function buildApp() {
  const app = Fastify({
    logger: { level: env.isProd ? "info" : "warn" },
    bodyLimit: 8 * 1024 * 1024, // 8 MB, for vault imports
  });

  app.register(cors, {
    origin: env.corsOrigin ? env.corsOrigin.split(",").map((s) => s.trim()) : true,
  });

  app.register(jwt, { secret: env.jwtSecret });

  app.decorate("authenticate", async (req, reply) => {
    try {
      await req.jwtVerify();
    } catch {
      reply.code(401).send({ error: "Not authenticated." });
    }
  });

  app.get("/api/health", async () => ({ status: "ok" }));

  app.register(authRoutes);
  app.register(promptRoutes);
  app.register(tagRoutes);
  app.register(dataRoutes);

  return app;
}
