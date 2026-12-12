-- Remember whether the user has answered "mark all past-due assignments as done?"
-- after their first Canvas import, so the question is only asked once.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> Run.

alter table public.canvas_feeds
  add column past_due_reviewed boolean not null default false;
