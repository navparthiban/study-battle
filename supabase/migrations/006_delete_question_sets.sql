-- Lets you delete your own saved question sets (dungeons), and never a sample.
--
-- Nothing else references `question_sets`, so a delete leaves no orphaned rows.
-- A delete that the rule blocks does not raise an error: it just removes zero
-- rows, so the app counts the deleted rows to tell the two cases apart.
--
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> Run.

create policy "Delete your own sets"
  on public.question_sets for delete
  to authenticated
  using (user_id = (select auth.uid()) and not is_sample);
