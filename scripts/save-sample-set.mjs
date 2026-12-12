// Saves the built-in common-sense questions as the sample dungeon (is_sample = true).
// It writes with the secret key, because Row Level Security stops signed-in users
// from creating samples. Safe to run again: it updates the existing sample.
//
//   npm run save-sample -- you@example.com
//
// The email picks which account owns the sample row (user_id cannot be empty).

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const EXPECTED_COUNTS = { easy: 6, medium: 6, hard: 18 };

const ownerEmail = process.argv[2]?.trim().toLowerCase();
if (!ownerEmail) {
  console.error("Usage: npm run save-sample -- <email of the account that will own the sample>");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set in .env.local.");
  process.exit(1);
}

const sampleSet = JSON.parse(
  readFileSync(new URL("../src/lib/questions/sample-set.json", import.meta.url), "utf8"),
);

for (const [level, expected] of Object.entries(EXPECTED_COUNTS)) {
  const actual = sampleSet.questions.filter((question) => question.difficulty === level).length;
  if (actual !== expected) {
    console.error(`Expected ${expected} ${level} questions but found ${actual}. Nothing was saved.`);
    process.exit(1);
  }
}

const supabase = createClient(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: userList, error: userError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
if (userError) {
  console.error(`Couldn't look up users: ${userError.message}`);
  process.exit(1);
}
const owner = userList.users.find((user) => user.email?.toLowerCase() === ownerEmail);
if (!owner) {
  console.error(`No account with the email ${ownerEmail}. Sign in to the app with it once first.`);
  process.exit(1);
}

const { data: existing, error: findError } = await supabase
  .from("question_sets")
  .select("id")
  .eq("is_sample", true)
  .eq("title", sampleSet.title)
  .maybeSingle();
if (findError) {
  console.error(`Couldn't check for an existing sample: ${findError.message}`);
  process.exit(1);
}

const row = { title: sampleSet.title, notes: sampleSet.notes, questions: sampleSet.questions };
const { data: saved, error: saveError } = existing
  ? await supabase.from("question_sets").update(row).eq("id", existing.id).select("id").single()
  : await supabase
      .from("question_sets")
      .insert({ ...row, user_id: owner.id, is_sample: true })
      .select("id")
      .single();
if (saveError) {
  console.error(`Couldn't save the sample: ${saveError.message}`);
  process.exit(1);
}

console.log(`${existing ? "Updated" : "Created"} the sample dungeon: ${saved.id}`);
console.log(`${sampleSet.questions.length} questions, owned by ${ownerEmail}.`);
