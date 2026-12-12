"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { availableProviders } from "@/lib/questions/cooldowns";
import { loadCooldowns, recordOutcomes } from "@/lib/questions/cooldownStore";
import { forcedFailureProvider, isAiFailureForced } from "@/lib/questions/forceFailure";
import {
  AllProvidersFailedError,
  generateQuestions,
  NotesTooShortError,
  prepareNotes,
  type ProviderAttempt,
  type QuestionProvider,
} from "@/lib/questions/generate";
import { batchFailureReason, type BatchFailure } from "@/lib/questions/dungeonStatus";
import { batchPlanFor, parseMode } from "@/lib/questions/modes";
import { getBackgroundProviders, getFirstBatchProviders } from "@/lib/questions/providers";
import {
  DIFFICULTIES,
  type Difficulty,
  type GeneratedQuestion,
  type Question,
} from "@/lib/questions/questions";
import {
  BATCH_SIZE,
  canAddQuestions,
  cleanTitle,
  deleteOutcome,
  missingBatches,
  parseStoredQuestions,
  withIds,
  type StoredQuestion,
} from "@/lib/questions/sets";
import { createClient } from "@/lib/supabase/server";

/** Questions written first, at the mode's first level, so the battle can start quickly. */
const FIRST_BATCH_SIZE = 6;

export type BatchResult =
  | {
      questions: Question[];
      wasTruncated: boolean;
      notesCharacters: number;
      attempts: ProviderAttempt[];
      /** Models left out of the chain because they failed recently. */
      skippedModels: string[];
      /** Models cooling from a 503, moved to the end of the chain as a last resort. */
      lastResortModels: string[];
      error?: undefined;
    }
  | {
      error: string;
      questions?: undefined;
      /** Filled in when every model failed, so the timing panel can show why. */
      failedBatch?: {
        notesCharacters: number;
        attempts: ProviderAttempt[];
        skippedModels: string[];
        lastResortModels: string[];
      };
    };

const GENERIC_ERROR = "Something went wrong generating questions. Please try again.";

async function generateBatch(
  rawNotes: string,
  providers: () => QuestionProvider[],
  count: number,
  avoid: GeneratedQuestion[] = [],
  difficulty: Difficulty = "easy",
): Promise<BatchResult> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { error: "Your sign-in expired. Please sign in again." };

  // For development: every model fails, and the shared cooldown table is left alone.
  const failureForced = isAiFailureForced();

  let prepared: ReturnType<typeof prepareNotes>;
  let chain: ReturnType<typeof availableProviders>;
  try {
    prepared = prepareNotes(rawNotes);
    chain = failureForced
      ? { providers: providers().map(forcedFailureProvider), skippedModels: [], lastResortModels: [] }
      : availableProviders(providers(), await loadCooldowns(), new Date());
  } catch (error) {
    if (error instanceof NotesTooShortError) return { error: error.message };
    console.error("Question generation failed:", (error as Error).message);
    return { error: GENERIC_ERROR };
  }
  const { notes, wasTruncated } = prepared;
  const { providers: available, skippedModels, lastResortModels } = chain;
  if (skippedModels.length > 0) {
    console.info(`[cooldowns] skipping ${skippedModels.join(", ")} (cooling down)`);
  }
  if (lastResortModels.length > 0) {
    console.info(`[cooldowns] trying ${lastResortModels.join(", ")} last (cooling from a 503)`);
  }

  try {
    const { questions, attempts } = await generateQuestions(notes, available, { count, avoid, difficulty });
    // Recording runs after the reply is sent, so it never slows the questions down.
    if (!failureForced) after(() => recordOutcomes(attempts));
    return {
      questions,
      wasTruncated,
      notesCharacters: notes.length,
      attempts,
      skippedModels,
      lastResortModels,
    };
  } catch (error) {
    if (error instanceof AllProvidersFailedError) {
      if (!failureForced) after(() => recordOutcomes(error.attempts));
      return {
        error: error.message,
        failedBatch: {
          notesCharacters: notes.length,
          attempts: error.attempts,
          skippedModels,
          lastResortModels,
        },
      };
    }
    console.error("Question generation failed:", (error as Error).message);
    return { error: GENERIC_ERROR };
  }
}

export type CreateSetResult =
  | (Extract<BatchResult, { questions: Question[] }> & { setId: string })
  | Extract<BatchResult, { error: string }>;

/**
 * Writes the first questions (easy in normal mode, otherwise the mode's own level) from the
 * fastest models and saves them, with the mode, as a new set, so the player can start right
 * away and replay the same set later.
 */
export async function createQuestionSet(
  rawNotes: string,
  rawTitle: string,
  rawMode: unknown,
): Promise<CreateSetResult> {
  const mode = parseMode(rawMode);
  if (typeof rawNotes !== "string" || typeof rawTitle !== "string" || mode === null) {
    return { error: GENERIC_ERROR };
  }

  const batch = await generateBatch(
    rawNotes,
    getFirstBatchProviders,
    FIRST_BATCH_SIZE,
    [],
    batchPlanFor(mode).first,
  );
  if (batch.error !== undefined) return batch;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("question_sets")
    .insert({
      title: cleanTitle(rawTitle),
      // The notes were already accepted above, so this cannot throw.
      notes: prepareNotes(rawNotes).notes,
      questions: withIds(batch.questions),
      mode,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("Saving the question set failed:", error?.message);
    return { error: "We wrote your questions but couldn't save them. Please try again." };
  }
  return { ...batch, setId: data.id };
}

export type AddBatchResult =
  /** `questions` is the whole set as saved, so the battle can use the new ones right away. */
  | { ok: true; questions: StoredQuestion[]; generated: boolean }
  | { ok: false; error: string; questions?: StoredQuestion[]; reason?: BatchFailure };

/**
 * Writes one more batch of questions at the given level into a saved set, from the
 * set's own notes. It only does so for the signed-in user's own sets, never for
 * a sample set, and only when the set's mode (read from the database, never from
 * the caller) still has a missing batch at that level, so a reload (or a second
 * call) costs nothing once the set is complete.
 */
export async function addQuestionsToSet(
  setId: string,
  difficulty: Difficulty,
): Promise<AddBatchResult> {
  if (!z.uuid().safeParse(setId).success || !DIFFICULTIES.some((level) => level === difficulty)) {
    return { ok: false, error: "That request didn't look right." };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return { ok: false, error: "Your sign-in expired. Please sign in again." };

  const { data: row } = await supabase
    .from("question_sets")
    .select("user_id, is_sample, notes, questions, mode")
    .eq("id", setId)
    .maybeSingle();
  if (!row || !canAddQuestions(row, auth.claims.sub)) {
    return { ok: false, error: "You can only add questions to your own dungeons." };
  }

  const mode = parseMode(row.mode);
  if (mode === null) {
    console.error("Adding questions to the set failed: unknown mode", row.mode);
    return { ok: false, error: GENERIC_ERROR };
  }

  const existing = parseStoredQuestions(row.questions);
  if (!missingBatches(existing, mode).includes(difficulty)) {
    return { ok: true, questions: existing, generated: false };
  }

  const batch = await generateBatch(
    row.notes,
    getBackgroundProviders,
    BATCH_SIZE,
    existing,
    difficulty,
  );
  if (batch.error !== undefined) {
    return {
      ok: false,
      error: batch.error,
      questions: existing,
      reason: batch.failedBatch ? batchFailureReason(batch.failedBatch.attempts) : "ai-busy",
    };
  }

  // Read the set again just before saving, in case another tab added this batch while we waited.
  const { data: latest } = await supabase
    .from("question_sets")
    .select("questions")
    .eq("id", setId)
    .maybeSingle();
  const current = parseStoredQuestions(latest?.questions);
  if (!missingBatches(current, mode).includes(difficulty)) {
    return { ok: true, questions: current, generated: false };
  }

  const updated = [...current, ...withIds(batch.questions)];
  const { error } = await supabase
    .from("question_sets")
    .update({ questions: updated })
    .eq("id", setId);
  if (error) {
    console.error("Adding questions to the set failed:", error.message);
    return { ok: false, error: GENERIC_ERROR, questions: current };
  }
  return { ok: true, questions: updated, generated: true };
}

export type DeleteSetResult = { ok: true } | { ok: false; error: string };

/**
 * Deletes one of the signed-in user's own dungeons, never a sample. The database
 * rules do the real blocking; they remove zero rows instead of raising an error,
 * so we count the deleted rows (see `deleteOutcome`).
 */
export async function deleteQuestionSet(setId: string): Promise<DeleteSetResult> {
  if (!z.uuid().safeParse(setId).success) {
    return { ok: false, error: "That request didn't look right." };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return { ok: false, error: "Your sign-in expired. Please sign in again." };

  const { data, error } = await supabase
    .from("question_sets")
    .delete()
    .eq("id", setId)
    .eq("is_sample", false)
    .select("id");
  if (error) {
    console.error("Deleting the question set failed:", error.message);
    return { ok: false, error: GENERIC_ERROR };
  }

  const outcome = deleteOutcome(data);
  if (outcome.ok) revalidatePath("/");
  return outcome;
}
