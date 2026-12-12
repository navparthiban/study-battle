-- Remembers which AI models recently failed, so question generation can skip
-- them for a while instead of waiting on them again. Shared by all users,
-- because every user's questions come from the same Gemini key.
--
-- Row Level Security is on with NO policies: the public (publishable) key
-- cannot read or write this table at all. Only the server, using the secret
-- key, can, because the secret key bypasses RLS.
--
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> Run.

create table public.model_cooldowns (
  model text primary key,
  skip_until timestamptz not null,
  reason text not null check (reason in ('overloaded', 'stalled', 'quota')),
  updated_at timestamptz not null default now()
);

alter table public.model_cooldowns enable row level security;
