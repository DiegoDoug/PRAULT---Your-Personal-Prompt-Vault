-- Prault initial schema. Self-contained: replaces the former Supabase backend.
-- Each account (users row) owns a private vault; isolation is enforced in the
-- API layer (every query is scoped by user_id), not by Postgres RLS.

create extension if not exists pgcrypto; -- gen_random_uuid()

-- Accounts -------------------------------------------------------------------
create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  password_hash text not null,
  display_name  text,
  created_at    timestamptz not null default now()
);

-- Prompts --------------------------------------------------------------------
create table if not exists prault_prompts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references users(id) on delete cascade,
  title          text not null default 'Untitled',
  body           text not null default '',
  output_example text not null default '',
  tags           text[] not null default '{}',
  use_count      integer not null default 0,
  last_used_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  fts            tsvector
);

-- Full-text search vector: title (A) > tags (B) > body (C) > output (D).
-- Also bumps updated_at on every write, matching the original behaviour.
create or replace function prault_prompts_fts_update() returns trigger
  language plpgsql as $$
begin
  new.fts :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english', array_to_string(new.tags, ' ')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.body, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(new.output_example, '')), 'D');
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists prault_prompts_fts_trg on prault_prompts;
create trigger prault_prompts_fts_trg
  before insert or update on prault_prompts
  for each row execute function prault_prompts_fts_update();

create index if not exists prault_prompts_user_idx
  on prault_prompts (user_id);
create index if not exists prault_prompts_fts_idx
  on prault_prompts using gin (fts);
create index if not exists prault_prompts_updated_idx
  on prault_prompts (user_id, updated_at desc);

-- Version history ------------------------------------------------------------
create table if not exists prault_prompt_versions (
  id             uuid primary key default gen_random_uuid(),
  prompt_id      uuid not null references prault_prompts(id) on delete cascade,
  user_id        uuid not null references users(id) on delete cascade,
  body           text not null,
  output_example text not null default '',
  label          text,
  worked         boolean not null default false,
  created_at     timestamptz not null default now()
);

create index if not exists prault_versions_prompt_idx
  on prault_prompt_versions (prompt_id, created_at desc);
