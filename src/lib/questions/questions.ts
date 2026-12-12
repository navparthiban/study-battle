import { z } from "zod";

/** The shape we ask the LLM to reply with. */
export const generatedQuestionSchema = z.object({
  question: z.string().trim().min(1),
  choices: z.array(z.string().trim().min(1)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(1),
  topic: z.string().trim().min(1),
});

export const generatedQuestionsSchema = z.object({
  questions: z.array(z.unknown()),
});

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** A question as the LLM writes it, before we label how hard it is. */
export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;

/**
 * A finished question. The difficulty is not reported by the LLM: each batch is
 * asked for one level and every question in it is labeled with that level.
 */
export type Question = GeneratedQuestion & { difficulty: Difficulty };

/**
 * Lowercase, strip punctuation and extra spaces, so near-identical text compares equal.
 * Letters from any alphabet stay, so "2π" and "2" are different choices.
 */
function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

const WORD_REFERRING_TO_MATERIAL =
  "equation|reaction|figure|table|diagram|graph|chart|image|slide|data|information|passage|text";

// Course items the player never sees. "final exam", never bare "final", so "the final product" is fine.
const COURSE_ITEM =
  "exam|quiz|midterm|final exam|homework|worksheet|problem set|practice problem";
const EARLIER_MODIFIER = "(?:past |previous |earlier |example |sample |practice |old )";

/** Phrases that point at material the player cannot see, such as "the provided equation". */
const MISSING_CONTENT_PATTERNS = [
  // "the past exam question", "this worksheet".
  new RegExp(`\\b(the|this|that) ${EARLIER_MODIFIER}?(${COURSE_ITEM})\\b`, "i"),
  // "in the previous question", "from the example problem", but not "the problem with X".
  new RegExp(`\\b(in|from) (the|this|that) ${EARLIER_MODIFIER}(question|problem|example)\\b`, "i"),
  // "mentioned in the lecture", "used in the worksheet", but not "used in this class of reactions".
  new RegExp(
    `\\b(mentioned|discussed|referenced|cited|featured|used|described) in (the|this|that) ${EARLIER_MODIFIER}?(${COURSE_ITEM}|lecture|lesson|notes|slides|reading)\\b`,
    "i",
  ),
  // "in the notes", "according to the lecture", "from these notes", but not "How do the notes define X?".
  /\b(in|from|according to) (the|these|this|your) (notes|lecture|lesson|slides)\b/i,
  /\bthe provided\b/i,
  /\b(the|this) (figure|table|diagram|graph|chart|image|slide)\b/i,
  // "the above equation" and "as shown below", but not "above its melting point".
  /\b(the|an?) (above|below)\b/i,
  /\b(shown|given|stated|described|listed|mentioned|provided|written|defined) (above|below)\b/i,
  new RegExp(`\\b(above|below) (${WORD_REFERRING_TO_MATERIAL})\\b`, "i"),
  new RegExp(`\\b(${WORD_REFERRING_TO_MATERIAL}) (above|below)\\b`, "i"),
];

/**
 * True when a question points at something the player never sees. Players get only
 * the question and four choices, so "in the provided equation" cannot be answered.
 * Only the question text is checked: "all of the above" is a fair choice to write.
 */
export function refersToMissingContent(question: Pick<GeneratedQuestion, "question">) {
  return MISSING_CONTENT_PATTERNS.some((pattern) => pattern.test(question.question));
}

/**
 * Keeps only questions that are well formed: four different choices, a valid
 * correct answer, and no question that repeats an earlier one. Malformed
 * questions are dropped rather than failing the whole set.
 */
export function cleanQuestions(rawQuestions: unknown[]): GeneratedQuestion[] {
  const seenQuestions = new Set<string>();
  const cleaned: GeneratedQuestion[] = [];

  for (const raw of rawQuestions) {
    const parsed = generatedQuestionSchema.safeParse(raw);
    if (!parsed.success) continue;

    const question = parsed.data;
    const distinctChoices = new Set(question.choices.map(normalize));
    if (distinctChoices.size !== question.choices.length) continue;

    const key = normalize(question.question);
    if (seenQuestions.has(key)) continue;
    seenQuestions.add(key);

    cleaned.push(question);
  }

  return cleaned;
}

/**
 * Shuffles a question's choices and moves `correctIndex` along with the right
 * answer. LLMs tend to put the correct answer in the same position, which
 * players would learn to exploit.
 */
export function shuffleChoices<T extends GeneratedQuestion>(
  question: T,
  random: () => number = Math.random,
): T {
  const order = question.choices.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  return {
    ...question,
    choices: order.map((index) => question.choices[index]),
    correctIndex: order.indexOf(question.correctIndex),
  };
}
