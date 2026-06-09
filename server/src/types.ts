import "@fastify/jwt";

// JWT payload shape + the authenticate decorator we add in app.ts.
declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string; email: string };
    user: { sub: string; email: string };
  }
}

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (
      req: import("fastify").FastifyRequest,
      reply: import("fastify").FastifyReply,
    ) => Promise<void>;
  }
}

// Row shapes returned to the client.
export interface User {
  id: string;
  email: string;
  display_name: string | null;
  created_at: string;
}

export interface Prompt {
  id: string;
  user_id: string;
  title: string;
  body: string;
  output_example: string;
  tags: string[];
  use_count: number;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PromptVersion {
  id: string;
  prompt_id: string;
  user_id: string;
  body: string;
  output_example: string;
  label: string | null;
  worked: boolean;
  created_at: string;
}
