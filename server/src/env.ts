// Centralised, validated environment configuration.

// Load a local .env file if present (zero-dependency, Node >= 20.12).
// In Docker / production, variables come from the environment directly.
try {
  process.loadEnvFile?.(".env");
} catch {
  // No .env file — rely on real environment variables.
}

const required = (name: string, fallback?: string): string => {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const devDefaultSecret = "dev-only-insecure-secret-change-me";

export const env = {
  port: Number(process.env.PORT ?? 8787),
  host: process.env.HOST ?? "0.0.0.0",
  databaseUrl: required(
    "DATABASE_URL",
    "postgres://prault:prault@localhost:5432/prault",
  ),
  jwtSecret: process.env.JWT_SECRET ?? devDefaultSecret,
  // Comma-separated list of allowed origins, or undefined to reflect any origin.
  corsOrigin: process.env.CORS_ORIGIN,
  isProd: process.env.NODE_ENV === "production",
};

if (env.isProd && env.jwtSecret === devDefaultSecret) {
  throw new Error(
    "JWT_SECRET must be set to a strong random value in production.",
  );
}
