# Changelog

All notable changes to Prault are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project aims to
follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

_Nothing yet._

## [1.0.0] — 2026-06-09

First public release. Prault is now fully self-hostable: clone the repo, set one
secret, and run `docker compose up`.

### Added

- **Self-contained backend** (`server/`) — a Fastify + Postgres API with
  email/password authentication (JWT). No third-party services required.
- **Retrieval-first search** — Postgres full-text search with a weighted
  `tsvector` (title > tags > body > output example), ranked so the best match is
  auto-selected. The saved output example is the recognizer.
- **Command palette** (`Ctrl`/`⌘ + K`) with live prompt results, actions, and
  saved searches, fully keyboard navigable.
- **Tag filters** and **saved searches** for narrowing a large vault.
- **Version history** — every body edit is snapshotted; compare any two versions
  with a word-level diff and restore an earlier one non-destructively.
- **One-keystroke copy** with use tracking, so frequently used prompts surface.
- **Import / export** — full-vault JSON export, plus import with skip / replace /
  keep-both conflict handling.
- **Responsive layout** — left rail collapses to a top bar under 900px; the
  preview becomes a full-screen slide-over drawer on mobile.
- **Accessibility** — visible keyboard focus rings, a modal focus trap, a
  shortcut-help sheet (`?`), and arrow/enter navigation in both search and
  version history.
- **Onboarding** — empty-state guidance that explains the core loop (search →
  recognize → copy → restore).
- **Deployment** — `Dockerfile` (web), `server/Dockerfile`, and a
  `docker-compose.yml` covering Postgres + API + nginx.
- **Database tooling** — SQL migrations with a runner, plus `seed` and `reset`
  scripts.
- **CI** — GitHub Actions running type-check, lint, and build for both the web
  app and the server on every push and pull request.
- Documentation: `README.md`, `DEPLOYMENT.md`, `.env.example` templates, and the
  MIT `LICENSE`.

[Unreleased]: https://github.com/DiegoDoug/PRAULT---Your-Personal-Prompt-Vault/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/DiegoDoug/PRAULT---Your-Personal-Prompt-Vault/releases/tag/v1.0.0
