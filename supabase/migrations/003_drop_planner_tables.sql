-- The project switched from the coursework planner to Study Battle, so the
-- planner's tables are no longer used. This deletes them and their data.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> Run.

drop table if exists public.assignments;
drop table if exists public.canvas_feeds;
