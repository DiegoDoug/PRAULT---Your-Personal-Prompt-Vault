# Deploying Prault

This guide covers running Prault for real — on a home server, a VPS, or a
Raspberry Pi. For a 30-second local trial, the [README](README.md) quick start is
enough; come here when you want it reachable, persistent, and behind HTTPS.

## What you're deploying

Three services, defined in `docker-compose.yml`:

| Service | Image | Role |
| --- | --- | --- |
| `db` | `postgres:16-alpine` | Stores everything. Data lives in the `prault_db` volume. |
| `server` | built from `server/` | The API. Runs migrations on start; never exposed directly. |
| `web` | built from `Dockerfile` | nginx serving the built app and reverse-proxying `/api` to `server`. |

Only `web` publishes a port. The browser talks to one origin, so there's no CORS
to configure.

---

## Prerequisites

- A host with **Docker** and **Docker Compose v2** (`docker compose version`).
- ~1 GB RAM is plenty. Works on `amd64` and `arm64` (Raspberry Pi 4/5 included —
  all three images are multi-arch).
- Optional but recommended: a domain name and a reverse proxy for HTTPS.

---

## Option A — Docker Compose (recommended)

```bash
git clone https://github.com/DiegoDoug/PRAULT---Your-Personal-Prompt-Vault.git prault
cd prault
cp .env.example .env
```

Edit `.env` and set the two things that matter:

```bash
# REQUIRED — sign auth tokens with a strong random secret:
JWT_SECRET=<paste the output of the command below>
# A database password (any non-default value):
POSTGRES_PASSWORD=<something long>
# Optional — host port the app is published on:
WEB_PORT=8080
```

Generate a strong `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
# or, without Node:
openssl rand -hex 48
```

Bring it up:

```bash
docker compose up -d --build
```

Open `http://<host>:8080` and **create an account**. The first account you
register is just a normal account — there's no separate admin. Migrations run
automatically, and your data persists in the `prault_db` volume across restarts.

Check status and logs:

```bash
docker compose ps
docker compose logs -f server
```

> **Note:** the bundled `pnpm seed` demo account is **not** created in production.
> Everyone registers their own account.

---

## Putting it behind HTTPS

Don't expose the raw `web` port to the internet. Put a reverse proxy in front and
let it terminate TLS. Point the proxy at the published `WEB_PORT`.

### Caddy (simplest — automatic HTTPS)

```caddyfile
prault.example.com {
    reverse_proxy localhost:8080
}
```

That's the whole config. Caddy fetches and renews a Let's Encrypt certificate
automatically.

### Nginx

```nginx
server {
    listen 443 ssl;
    server_name prault.example.com;

    ssl_certificate     /etc/letsencrypt/live/prault.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/prault.example.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Traefik

Add labels to the `web` service in `docker-compose.yml` (router + your existing
certresolver), or route to it by container name from a shared Traefik network.

To keep the app fully private instead of public, skip the proxy and reach it over
a VPN such as **Tailscale** or **WireGuard** — bind `WEB_PORT` to the VPN
interface only.

---

## Raspberry Pi notes

Nothing special is required — the images are `arm64`. On a Pi:

- Use 64-bit Raspberry Pi OS (or any arm64 Linux).
- The first `docker compose up --build` compiles the web app; on a Pi 4 this takes
  a few minutes. A Pi 5 is noticeably quicker.
- Pair it with Caddy for `*.lan` routing or Tailscale for remote access.

---

## Option B — Manual (no Docker)

You need Node 20.12+, [pnpm](https://pnpm.io) 11+, a Postgres 14+ server, and any
static file host or reverse proxy.

**API server:**

```bash
cd server
pnpm install --frozen-lockfile
DATABASE_URL=postgres://user:pass@localhost:5432/prault \
JWT_SECRET=<strong-secret> NODE_ENV=production \
  pnpm migrate
DATABASE_URL=... JWT_SECRET=... NODE_ENV=production pnpm start
```

Run it under a process manager (systemd, pm2) so it restarts on boot. A minimal
systemd unit:

```ini
[Service]
WorkingDirectory=/opt/prault/server
Environment=NODE_ENV=production
Environment=DATABASE_URL=postgres://user:pass@localhost:5432/prault
Environment=JWT_SECRET=your-strong-secret
ExecStart=/usr/bin/pnpm start
Restart=always
```

**Web app:**

```bash
pnpm install --frozen-lockfile
pnpm build            # outputs to dist/
```

Serve `dist/` with any static host and proxy `/api` to the server (port 8787).
The `nginx.conf` in this repo is a working reference for that proxy.

---

## Backup & restore

You have two layers, and you want both.

**1. Database dump (the source of truth):**

```bash
# Back up
docker compose exec -T db pg_dump -U prault prault > prault-backup.sql

# Restore into a fresh stack
docker compose exec -T db psql -U prault -d prault < prault-backup.sql
```

Automate it with a cron job that keeps the last N dumps off-box.

**2. In-app export (portable, human-readable):**

In **Settings → Backup & restore**, **Export** downloads your whole vault as
JSON. **Import** reads it back on any Prault instance, with skip / replace /
keep-both conflict handling. Use this to move between machines or keep a copy you
can read without Postgres.

---

## Updating

```bash
cd prault
git pull
docker compose up -d --build
```

Migrations run automatically on server start. The `prault_db` volume is left
untouched, so your data carries over. Pin to a released version with
`git checkout v1.0.0` if you prefer controlled upgrades.

## Resetting / wiping

To destroy **all** data and start clean:

```bash
docker compose down -v        # -v removes the prault_db volume
docker compose up -d --build
```

For a schema-only reset during development (keeps the container, drops tables and
re-migrates), run `pnpm reset` in `server/`. It refuses to run when
`NODE_ENV=production` unless you set `ALLOW_RESET=1`.

---

## Security checklist

- [ ] `JWT_SECRET` is a long random value, unique to this deployment, never
      committed. Rotating it logs everyone out (tokens become invalid).
- [ ] `POSTGRES_PASSWORD` is changed from the default.
- [ ] The `web` port is reached only through an HTTPS reverse proxy or a VPN —
      not exposed raw to the internet.
- [ ] `.env` is not committed (it's already in `.gitignore`).
- [ ] Database backups run on a schedule and are stored off the host.
- [ ] You keep the host and images updated (`docker compose pull` / rebuild).

Each account is an isolated vault — there is no cross-account access — but Prault
has no rate limiting or email verification built in. If you open registration to
the public internet, front it with something that does (e.g. Caddy/Cloudflare
rate limiting), or keep it on a private network.

---

## Troubleshooting

**`server` exits with "JWT_SECRET must be set" —** you're in `NODE_ENV=production`
without a real `JWT_SECRET`. Set it in `.env` and `docker compose up -d`.

**Web loads but every API call fails —** check `docker compose logs server`. Most
often the database isn't ready yet (the server waits for a healthy `db`) or
`DATABASE_URL` is wrong.

**Port already in use —** change `WEB_PORT` in `.env` and re-run
`docker compose up -d`.

**"Your session expired" right after signing in —** the `JWT_SECRET` changed
between restarts (e.g. it was empty and got a new dev default each boot). Set a
fixed value in `.env`.

**Data disappeared after `docker compose down` —** you ran it with `-v`, which
removes the volume. Without `-v`, data persists.
