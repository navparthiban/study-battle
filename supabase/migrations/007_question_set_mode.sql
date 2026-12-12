-- Gives each saved question set (dungeon) a difficulty mode, chosen when it is
-- created and never changed afterwards:
--   * 'normal': easy, then medium, then hard questions, room by room.
--   * 'easy', 'medium', 'hard': every question is of that one level.
--
-- Every set that already exists, the sample included, becomes 'normal', which
-- is how they were written.
--
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> Run.

alter table public.question_sets
  add column mode text not null default 'normal'
  constraint question_sets_mode_check check (mode in ('normal', 'easy', 'medium', 'hard'));
