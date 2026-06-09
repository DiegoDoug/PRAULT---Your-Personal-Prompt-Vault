# Prault API server
FROM node:22-alpine

WORKDIR /app
RUN corepack enable

# Install dependencies first for better layer caching.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

ENV NODE_ENV=production
EXPOSE 8787

# Apply migrations, then start the API.
CMD ["sh", "-c", "pnpm migrate && pnpm start"]
