-- Akosian web app schema (Neon Postgres)

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  google_sub text unique,
  email text,
  name text,
  picture text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  user_agent text
);

create table if not exists entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null,
  note text not null default '',
  logged_at timestamptz not null default now(),
  source text not null default 'manual',
  source_id text,
  created_at timestamptz not null default now()
);

-- One connection per user and provider (whoop, garmin).
create table if not exists connections (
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
);

-- One health profile per user (age, sex, height, weight).
create table if not exists profiles (
  user_id uuid primary key references users(id) on delete cascade,
  age integer,
  biological_sex text not null default 'unspecified',
  height_cm numeric,
  weight_kg numeric,
  updated_at timestamptz not null default now()
);

-- Journal checklist items.
create table if not exists journal_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  text text not null,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Journal habit tracker: one log row per user and day, active habit ids, and custom habits.
create table if not exists journal_days (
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
);

create table if not exists journal_habits (
  user_id uuid not null references users(id) on delete cascade,
  habit_id text not null,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, habit_id)
);

create table if not exists journal_custom_habits (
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
);

create index if not exists sessions_user_id_idx on sessions (user_id);
create index if not exists sessions_expires_at_idx on sessions (expires_at);
create index if not exists entries_user_logged_idx on entries (user_id, logged_at desc);
create index if not exists journal_items_user_idx on journal_items (user_id, created_at);
create unique index if not exists entries_user_source_idx
  on entries (user_id, source, source_id) where source_id is not null;
