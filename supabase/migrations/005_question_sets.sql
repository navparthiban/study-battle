-- A saved set of questions for one dungeon run, written from one set of notes.
-- Retrying after a defeat reuses the saved set, so no new questions are generated.
--
-- `questions` is a JSON array. Each item has an `id`, the question, four
-- choices, `correctIndex`, `explanation`, `topic` and `difficulty`. The set is
-- saved as soon as the first (easy) batch is ready, and the medium and hard
-- batches are added later while the player is already fighting.
--
-- `notes` is kept so those later batches can be written from the same notes.
--
-- Row Level Security:
--   * You can read your own sets, plus any set marked `is_sample`.
--   * You can only create and change your own sets, and never a sample.
--     Samples are marked by hand in the Supabase dashboard.
--
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> Run.

create table public.question_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  notes text not null,
  questions jsonb not null default '[]'::jsonb,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index question_sets_user_id_created_at_idx
  on public.question_sets (user_id, created_at desc);

alter table public.question_sets enable row level security;

create policy "Read your own sets and the samples"
  on public.question_sets for select
  to authenticated
  using (user_id = (select auth.uid()) or is_sample);

create policy "Create your own sets"
  on public.question_sets for insert
  to authenticated
  with check (user_id = (select auth.uid()) and not is_sample);

create policy "Change your own sets"
  on public.question_sets for update
  to authenticated
  using (user_id = (select auth.uid()) and not is_sample)
  with check (user_id = (select auth.uid()) and not is_sample);
