# Prault

Your prompts, found in three seconds.

Prault is a self-hosted vault for the prompts you keep reusing. Save a prompt
once — along with an example of the output it produced — and the next time you
need it, search, recognize it by that output, and copy it out in a keystroke. No
more rewriting a good prompt from scratch because you can't find the old one.

It's built for the moment mid-task: *"I need that prompt right now."* Desktop is
the primary surface (heavy search, authoring, version history); mobile is a
companion for fast capture and emergency retrieval.

Prault does **not** run prompts for you, call any AI API, or try to improve your
wording. It stores and retrieves. That's the whole job, and it does it well.

---

## Features

- **Find-by-result retrieval.** Full-text search across title, body, output
  example, and tags, ranked so the best match is auto-selected. The saved output
  example is the recognizer — you know it's the right prompt at a glance.
- **Command palette** (`Ctrl`/`⌘ + K`) for jump-to-prompt, actions, and saved
  searches with full keyboard navigation.
- **Tag filters and saved searches** to narrow quickly once the vault grows.
- **Version history with diffs.** Every body edit is snapshotted; compare any two
  versions and restore an earlier one non-destructively.
- **One-keystroke copy** with use tracking, so your most-used prompts surface.
- **Responsive.** A real mobile layout (single pane, slide-over preview, top bar)
  rather than a shrunk desktop.
- **Accessible.** Visible keyboard focus, a modal focus trap, a shortcut-help
  sheet (`?`), and arrow/enter navigation in both search and version history.
- **Backup symmetry.** Export your whole vault to JSON and import it back, with
  skip / replace / keep-both conflict handling.
- **Self-hosted and private.** Your prompts live in your Postgres. Nothing leaves
  your server.

## Screenshots

Run it and you'll see a two-column workspace: a ranked results list on the left
(each row showing its output example as the recognizer) and the selected prompt
on the right, ready to copy. On narrow screens it collapses to a single pane with
a slide-over preview.

> Add your own captures to `docs/screenshots/` and reference them here.

---

## Quick start (Docker)

The fastest path. You need Docker with Compose v2.

```bash
git clone https://github.com/DiegoDoug/PRAULT---Your-Personal-Prompt-Vault.git prault
cd prault
cp .env.example .env
# edit .env and set a strong JWT_SECRET (see the comment in the file)
docker compose up -d --build
```

Open <http://localhost:8080> and create an account. That's it — the database is
migrated automatically on first boot, and your data persists in a Docker volume.

For production deployments — HTTPS, reverse proxy, backups, Raspberry Pi, and a
security checklist — see **[DEPLOYMENT.md](DEPLOYMENT.md)**.

The stack is three services:

- **db** — Postgres 16 (data in the `prault_db` volume)
- **server** — the API (Node + Fastify), runs migrations on start
- **web** — nginx serving the built app and reverse-proxying `/api` to the server

Change the published port with `WEB_PORT` in `.env`.

## Local development (without Docker)

You need Node 22+, [pnpm](https://pnpm.io) 11+, and a Postgres 14+ database.

**1. Start Postgres** (any instance works; here's a throwaway one):

```bash
docker run -d --name prault-pg -e POSTGRES_USER=prault \
  -e POSTGRES_PASSWORD=prault -e POSTGRES_DB=prault -p 5432:5432 postgres:16-alpine
```

**2. Run the API server:**

```bash
cd server
pnpm install
cp .env.example .env          # defaults already point at the Postgres above
pnpm migrate                  # create the schema
pnpm seed                     # optional: a demo account + sample prompts
pnpm dev                      # API on http://localhost:8787
```

`pnpm seed` creates `demo@prault.app` / `prompt-vault-demo` so you have something
to look at. Skip it for a clean vault.

**3. Run the web app** (in another terminal, from the repo root):

```bash
pnpm install
pnpm dev                      # app on http://localhost:5173
```

The Vite dev server proxies `/api` to `http://localhost:8787`, so there's no CORS
setup and no web env file needed.

---

## Configuration

### Server (`server/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | `postgres://prault:prault@localhost:5432/prault` | Postgres connection string |
| `JWT_SECRET` | yes in prod | dev placeholder | Secret for signing auth tokens. Generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `PORT` | no | `8787` | Port the API listens on |
| `HOST` | no | `0.0.0.0` | Bind address |
| `CORS_ORIGIN` | no | reflect any | Comma-separated allowed origins. Not needed when the web app is same-origin (Docker / dev proxy) |
| `SEED_EMAIL` / `SEED_PASSWORD` | no | demo creds | Override the demo account `pnpm seed` creates |

### Web (`.env` at repo root)

For Docker Compose, this same file holds `JWT_SECRET`, `POSTGRES_PASSWORD`, and
`WEB_PORT`. The web app itself needs no build-time config — it calls `/api` on its
own origin by default. Override only for a cross-origin backend:

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | `/api` | Base URL of the API |
| `VITE_DEV_API_TARGET` | `http://localhost:8787` | Where `pnpm dev` proxies `/api` |

---

## Database: migrations, seed, reset

All run from `server/`:

```bash
pnpm migrate    # apply any pending migrations (forward-only, tracked in schema_migrations)
pnpm seed       # idempotently insert a demo account + sample prompts
pnpm reset      # DROP all tables and re-migrate — destroys all data
```

Migrations are plain SQL files in `server/migrations/`, applied in filename order
and recorded so each runs once. To add one, drop a new `NNNN_name.sql` file in.

`reset` refuses to run when `NODE_ENV=production` unless you set `ALLOW_RESET=1`.

## Backup & restore

In **Settings → Backup & restore**:

- **Export** downloads your entire vault as a single JSON file.
- **Import** reads a Prault export back in. On a title clash you choose: keep
  yours, replace yours, or keep both.

Export/import is the portable format — move your vault between instances, or keep
periodic backups. (The Postgres volume is the live store; this is the human-
readable copy.)

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Ctrl`/`⌘ + K` | Command palette |
| `/` | Jump to search |
| `↑` `↓` | Move between results |
| `Ctrl`/`⌘ + C` | Copy the selected prompt |
| `Enter` | Open the highlighted prompt (mobile) |
| `Esc` | Clear search · close dialogs |
| `?` | Show the shortcut help |

In version history, `↑`/`↓` change the compared version and `Shift`+`↑`/`↓`
change the baseline.

---

## Architecture

```
prault/
├─ src/                 React 19 + Vite + TypeScript SPA (the web app)
│  ├─ app/              shell, routing
│  ├─ features/         auth · prompts · search · versions · settings · tags
│  └─ shared/           ui primitives, hooks, lib (api client, clipboard, diff)
├─ server/              Fastify + Postgres API (auth, prompts, versions, tags)
│  ├─ src/routes/       auth · prompts · tags · data (export/import)
│  ├─ migrations/       forward-only SQL
│  └─ scripts/          migrate · seed · reset
├─ Dockerfile          web image (build → nginx)
├─ docker-compose.yml  db + server + web
└─ .github/workflows/  CI (typecheck · lint · build)
```

The app talks to the API over REST with a JWT in `localStorage`. Each account is
an isolated vault — there's no sharing or multi-tenant data mixing; every query
is scoped to the signed-in user. Search uses Postgres full-text search with a
weighted `tsvector` (title > tags > body > output example).

## Scripts

Web (repo root):

| Command | What it does |
| --- | --- |
| `pnpm dev` | Vite dev server |
| `pnpm build` | Type-check + production build |
| `pnpm typecheck` | `tsc` only |
| `pnpm lint` | ESLint |

Server (`server/`): `pnpm dev`, `pnpm start`, `pnpm migrate`, `pnpm seed`,
`pnpm reset`, `pnpm typecheck`, `pnpm lint`.

## Contributing / CI

GitHub Actions runs type-check, lint, and build for both the web app and the
server on every push and pull request (`.github/workflows/ci.yml`). Keep those
green.

## Changelog

Release history lives in [CHANGELOG.md](CHANGELOG.md).

## License

MIT — see [LICENSE](LICENSE).
