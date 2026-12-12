-- Milestone 1 tables: each user's Canvas feed link and their assignments.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> Run.

create table public.canvas_feeds (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  feed_url text not null,
  last_synced_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source text not null check (source in ('canvas', 'syllabus', 'manual')),
  -- The source's own ID for this item (Canvas event UID), used to update
  -- instead of duplicate when re-syncing.
  source_uid text,
  title text not null check (length(trim(title)) > 0),
  course text,
  due_at timestamptz,
  url text,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source, source_uid)
);

create index assignments_user_due_idx on public.assignments (user_id, due_at);

-- Row Level Security: every user can only see and change their own rows.
alter table public.canvas_feeds enable row level security;
alter table public.assignments enable row level security;

create policy "Users manage their own Canvas feed"
  on public.canvas_feeds for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own assignments"
  on public.assignments for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
