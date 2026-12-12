import { z } from "zod";
import { minimumUsableQuestions } from "./generate";
import {
  DIFFICULTIES,
  generatedQuestionSchema,
  type Difficulty,
  type Question,
} from "./questions";
import { batchPlanFor, type DungeonMode } from "./modes";

/** A question as saved in a set. The id stays the same across replays, so a battle can say which ones you missed. */
export const storedQuestionSchema = generatedQuestionSchema.extend({
  id: z.string().min(1),
  difficulty: z.enum(DIFFICULTIES),
});

export type StoredQuestion = z.infer<typeof storedQuestionSchema>;

export const MAX_TITLE_LENGTH = 100;
export const DEFAULT_TITLE = "Pasted notes";

/** Gives freshly written questions their ids, ready to be saved. */
export function withIds(questions: Question[]): StoredQuestion[] {
  return questions.map((question) => ({ ...question, id: crypto.randomUUID() }));
}

/** Reads the saved JSON back. A damaged question is dropped rather than breaking the whole set. */
export function parseStoredQuestions(raw: unknown): StoredQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    const parsed = storedQuestionSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

/** A short, safe title: trimmed, capped in length, and never empty. */
export function cleanTitle(rawTitle: string) {
  const title = rawTitle.trim().replace(/\.pdf$/i, "").trim().slice(0, MAX_TITLE_LENGTH);
  return title.length > 0 ? title : DEFAULT_TITLE;
}

/** How many saved questions there are at each level, for status lines. */
export function countByDifficulty(questions: StoredQuestion[]) {
  return {
    easy: questions.filter((question) => question.difficulty === "easy").length,
    medium: questions.filter((question) => question.difficulty === "medium").length,
    hard: questions.filter((question) => question.difficulty === "hard").length,
  };
}

/** How many questions each background batch asks for. */
export const BATCH_SIZE = 6;

/**
 * The batches that still need writing, for the dungeon's mode (see `batchPlanFor`). The first
 * batch is written at creation, so it counts as already planned for its level. A later batch
 * counts as written once its level has the earlier batches at full size plus at least the fewest
 * questions a batch may return (4 of 6): in normal mode that is 4 for medium and 4, then 10, then
 * 16 for the three hard batches; in a single-level mode it is 10, 16, 22 and 28 of that level.
 * Questions of other levels are not counted for a level. A reload retries only what is missing.
 * The rare short batch costs one extra batch later, which is better than counting two full
 * batches as three.
 */
export function missingBatches(
  questions: StoredQuestion[],
  mode: DungeonMode,
): Difficulty[] {
  const counts = countByDifficulty(questions);
  const plan = batchPlanFor(mode);
  const batchesPlanned = { easy: 0, medium: 0, hard: 0 };
  batchesPlanned[plan.first] += 1;
  return plan.later.filter((level) => {
    const earlierBatches = batchesPlanned[level];
    batchesPlanned[level] += 1;
    return counts[level] < earlierBatches * BATCH_SIZE + minimumUsableQuestions(BATCH_SIZE);
  });
}

export const DELETE_FAILED_MESSAGE =
  "Couldn't delete that dungeon. It may already be gone, or it isn't yours.";

/**
 * A delete the database rules block doesn't raise an error: it just removes zero
 * rows. So a delete only counts as done when exactly one row was removed.
 */
export function deleteOutcome(deletedRows: unknown[]): { ok: true } | { ok: false; error: string } {
  return deletedRows.length === 1 ? { ok: true } : { ok: false, error: DELETE_FAILED_MESSAGE };
}

/** Only the owner may add questions, and never to a sample set. */
export function canAddQuestions(
  questionSet: { user_id: string; is_sample: boolean },
  userId: string,
) {
  return questionSet.user_id === userId && !questionSet.is_sample;
}
