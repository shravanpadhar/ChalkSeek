-- sql/001_init.sql
create table if not exists usage_counter (
  scope      text        not null,          -- 'global' or a salted visitor hash
  window_key text        not null,          -- '2026-12-28' or '2026-12-28T17'
  used       integer     not null default 0,
  expires_at timestamptz not null,
  primary key (scope, window_key)
);

create table if not exists answer_cache (
  cache_key  text        primary key,       -- sha256, see 8.7
  payload    jsonb       not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists feedback (
  id         bigint generated always as identity primary key,
  cache_key  text        not null,
  helpful    boolean     not null,
  reason     text        check (reason in ('wrong_moment','wrong_answer','should_refuse','other')),
  created_at timestamptz not null default now()
);

create index if not exists usage_expiry on usage_counter (expires_at);
create index if not exists cache_expiry on answer_cache (expires_at);
