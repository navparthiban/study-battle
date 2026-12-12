import type { SupabaseClient } from "@supabase/supabase-js";

/** The id of the built-in sample dungeon, or null if it hasn't been saved or can't be loaded. */
export async function findSampleSetId(supabase: SupabaseClient): Promise<string | null> {
  const { data, error } = await supabase
    .from("question_sets")
    .select("id")
    .eq("is_sample", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) console.error("Couldn't load the sample dungeon:", error.message);
  return data?.id ?? null;
}
