import { neon } from "@neondatabase/serverless";

let client = null;
let schemaReady = null;

export function connectionString() {
  return (process.env.DATABASE_URL || process.env.POSTGRES_URL || "").trim();
}

export function hasDb() {
  return Boolean(connectionString());
}

export function getSql() {
  if (!client) {
    const url = connectionString();
    if (!url) throw new Error("DATABASE_URL is not set");
    client = neon(url);
  }
  return client;
}

// Create the tables on first use, so a fresh database works with no extra step.
export async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async function () {
      const sql = getSql();
      await sql`create table if not exists users (
        id uuid primary key default gen_random_uuid(),
        google_sub text unique,
        email text,
        name text,
        picture text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )`;
      await sql`create table if not exists sessions (
        token_hash text primary key,
        user_id uuid not null references users(id) on delete cascade,
        created_at timestamptz not null default now(),
        expires_at timestamptz not null,
        user_agent text
      )`;
      await sql`create table if not exists entries (
        id uuid primary key default gen_random_uuid(),
        user_id uuid not null references users(id) on delete cascade,
        kind text not null,
        note text not null default '',
        logged_at timestamptz not null default now(),
        created_at timestamptz not null default now()
      )`;
      await sql`alter table entries add column if not exists source text not null default 'manual'`;
      await sql`alter table entries add column if not exists source_id text`;
      await sql`create table if not exists connections (
        id uuid primary key default gen_random_uuid(),
        user_id uuid not null references users(id) on delete cascade,
        provider text not null,
        provider_user_id text,
        account_label text,
        access_token text,
        refresh_token text,
        token_expires_at timestamptz,
        api_key text,
        last_sync_at timestamptz,
        last_sync_status text,
        last_sync_error text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        unique (user_id, provider)
      )`;
      await sql`create table if not exists metrics (
        user_id uuid not null references users(id) on delete cascade,
        day date not null,
        source text not null,
        steps numeric,
        active_calories numeric,
        distance_m numeric,
        hrv_ms numeric,
        resting_hr numeric,
        avg_hr numeric,
        sleep_hours numeric,
        sleep_deep_hours numeric,
        sleep_rem_hours numeric,
        sleep_awake_hours numeric,
        sleep_has_stages boolean,
        resp_rate numeric,
        blood_oxygen numeric,
        recovery numeric,
        updated_at timestamptz not null default now(),
        primary key (user_id, day, source)
      )`;
      await sql`create table if not exists profiles (
        user_id uuid primary key references users(id) on delete cascade,
        age integer,
        biological_sex text not null default 'unspecified',
        height_cm numeric,
        weight_kg numeric,
        updated_at timestamptz not null default now()
      )`;
      await sql`create table if not exists journal_items (
        id uuid primary key default gen_random_uuid(),
        user_id uuid not null references users(id) on delete cascade,
        text text not null,
        done boolean not null default false,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )`;
      await sql`create table if not exists journal_days (
        user_id uuid not null references users(id) on delete cascade,
        day date not null,
        completed jsonb not null default '{}'::jsonb,
        counters jsonb not null default '{}'::jsonb,
        hydration numeric not null default 0,
        mood integer,
        note text not null default '',
        autofill jsonb not null default '{}'::jsonb,
        updated_at timestamptz not null default now(),
        primary key (user_id, day)
      )`;
      await sql`create table if not exists journal_habits (
        user_id uuid not null references users(id) on delete cascade,
        habit_id text not null,
        sort integer not null default 0,
        created_at timestamptz not null default now(),
        primary key (user_id, habit_id)
      )`;
      await sql`create table if not exists journal_custom_habits (
        user_id uuid not null references users(id) on delete cascade,
        habit_id text not null,
        label text not null,
        emoji text not null default '⭐',
        category text not null default 'daytime',
        type text not null default 'binary',
        target integer,
        unit text,
        decimals integer,
        step numeric,
        created_at timestamptz not null default now(),
        primary key (user_id, habit_id)
      )`;
      await sql`create index if not exists sessions_user_id_idx on sessions (user_id)`;
      await sql`create index if not exists sessions_expires_at_idx on sessions (expires_at)`;
      await sql`create index if not exists entries_user_logged_idx on entries (user_id, logged_at desc)`;
      await sql`create unique index if not exists entries_user_source_idx
        on entries (user_id, source, source_id) where source_id is not null`;
      await sql`create index if not exists journal_items_user_idx on journal_items (user_id, created_at)`;
    })().catch(function (err) {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}
