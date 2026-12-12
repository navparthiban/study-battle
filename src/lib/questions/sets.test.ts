import { describe, expect, it } from "vitest";
import type { Question } from "./questions";
import {
  BATCH_SIZE,
  canAddQuestions,
  cleanTitle,
  countByDifficulty,
  DEFAULT_TITLE,
  DELETE_FAILED_MESSAGE,
  deleteOutcome,
  MAX_TITLE_LENGTH,
  missingBatches,
  parseStoredQuestions,
  withIds,
} from "./sets";

const question: Question = {
  question: "What does the mitochondria produce?",
  choices: ["ATP", "DNA", "Glucose", "Oxygen"],
  correctIndex: 0,
  explanation: "The notes say mitochondria make ATP.",
  topic: "Cell biology",
  difficulty: "easy",
};

describe("withIds", () => {
  it("gives every question its own id and keeps the rest", () => {
    const [first, second] = withIds([question, { ...question, question: "Another?" }]);
    expect(first.id).not.toBe(second.id);
    expect(first).toMatchObject(question);
  });
});

describe("parseStoredQuestions", () => {
  it("round-trips questions that were saved", () => {
    const saved = withIds([question]);
    expect(parseStoredQuestions(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });

  it("drops damaged questions instead of failing the whole set", () => {
    const [good] = withIds([question]);
    const noId = { ...good, id: "" };
    const badLevel = { ...good, id: "x", difficulty: "impossible" };
    expect(parseStoredQuestions([good, noId, badLevel, "junk", null])).toEqual([good]);
  });

  it("returns nothing when the saved value is not a list", () => {
    expect(parseStoredQuestions(null)).toEqual([]);
    expect(parseStoredQuestions({ questions: [] })).toEqual([]);
  });
});

describe("cleanTitle", () => {
  it("drops .pdf and trims", () => {
    expect(cleanTitle("  Lecture 15 Pre Lecture.pdf ")).toBe("Lecture 15 Pre Lecture");
  });

  it("falls back to a default for an empty title", () => {
    expect(cleanTitle("   ")).toBe(DEFAULT_TITLE);
    expect(cleanTitle(".pdf")).toBe(DEFAULT_TITLE);
  });

  it("caps very long titles", () => {
    expect(cleanTitle("a".repeat(500))).toHaveLength(MAX_TITLE_LENGTH);
  });
});

describe("countByDifficulty", () => {
  it("counts each level", () => {
    const questions = withIds([
      question,
      question,
      { ...question, difficulty: "hard" },
    ]);
    expect(countByDifficulty(questions)).toEqual({ easy: 2, medium: 0, hard: 1 });
  });
});

/** A saved set with this many questions at each level. */
function setWith(counts: { easy?: number; medium?: number; hard?: number }) {
  const make = (difficulty: Question["difficulty"], count: number) =>
    withIds(Array.from({ length: count }, (_, i) => ({ ...question, question: `${difficulty} ${i}?`, difficulty })));
  return [
    ...make("easy", counts.easy ?? 0),
    ...make("medium", counts.medium ?? 0),
    ...make("hard", counts.hard ?? 0),
  ];
}

describe("missingBatches", () => {
  it("wants a medium and three hard batches when only easy questions exist", () => {
    expect(missingBatches(setWith({ easy: BATCH_SIZE }), "normal")).toEqual([
      "medium",
      "hard",
      "hard",
      "hard",
    ]);
  });

  it("wants nothing once every batch has been written", () => {
    expect(missingBatches(setWith({ easy: 6, medium: 6, hard: 18 }), "normal")).toEqual([]);
  });

  it("retries only the batches that are missing", () => {
    expect(missingBatches(setWith({ easy: 6, medium: 6, hard: 6 }), "normal")).toEqual(["hard", "hard"]);
    expect(missingBatches(setWith({ easy: 6, medium: 6, hard: 12 }), "normal")).toEqual(["hard"]);
    expect(missingBatches(setWith({ easy: 6, hard: 18 }), "normal")).toEqual(["medium"]);
  });

  it("accepts a batch that came back short but usable", () => {
    expect(missingBatches(setWith({ easy: 6, medium: 4, hard: 16 }), "normal")).toEqual([]);
  });

  it("does not count two full hard batches as three", () => {
    expect(missingBatches(setWith({ easy: 6, medium: 6, hard: 12 }), "normal")).toEqual(["hard"]);
  });

  it("still wants the later hard batches when only the first one is written", () => {
    expect(missingBatches(setWith({ easy: 6, medium: 5, hard: 5 }), "normal")).toEqual(["hard", "hard"]);
  });

  it("easy mode wants four more easy batches after the first", () => {
    const easy = ["easy", "easy", "easy", "easy"];
    expect(missingBatches(setWith({ easy: 6 }), "easy")).toEqual(easy);
    expect(missingBatches(setWith({ easy: 10 }), "easy")).toEqual(easy.slice(1));
    expect(missingBatches(setWith({ easy: 16 }), "easy")).toEqual(easy.slice(2));
    expect(missingBatches(setWith({ easy: 22 }), "easy")).toEqual(easy.slice(3));
    expect(missingBatches(setWith({ easy: 28 }), "easy")).toEqual([]);
  });

  it("easy mode wants nothing once 30 easy questions exist, whatever else is there", () => {
    expect(missingBatches(setWith({ easy: 30, medium: 3, hard: 2 }), "easy")).toEqual([]);
  });

  it("easy mode ignores questions of other levels", () => {
    expect(missingBatches(setWith({ easy: 6, hard: 20 }), "easy")).toEqual([
      "easy",
      "easy",
      "easy",
      "easy",
    ]);
  });

  it("hard mode wants four more hard batches after the first", () => {
    expect(missingBatches(setWith({ hard: 6 }), "hard")).toEqual(["hard", "hard", "hard", "hard"]);
  });
});

describe("deleteOutcome", () => {
  it("counts exactly one deleted row as done", () => {
    expect(deleteOutcome([{ id: "a" }])).toEqual({ ok: true });
  });

  it("reports an error when no row was deleted, as when the database rules block it", () => {
    expect(deleteOutcome([])).toEqual({ ok: false, error: DELETE_FAILED_MESSAGE });
  });

  it("reports an error when more than one row was deleted", () => {
    expect(deleteOutcome([{ id: "a" }, { id: "b" }])).toEqual({
      ok: false,
      error: DELETE_FAILED_MESSAGE,
    });
  });
});

describe("canAddQuestions", () => {
  const mine = { user_id: "me", is_sample: false };

  it("allows the owner to add to their own set", () => {
    expect(canAddQuestions(mine, "me")).toBe(true);
  });

  it("refuses someone else's set", () => {
    expect(canAddQuestions(mine, "someone-else")).toBe(false);
  });

  it("refuses a sample set, even for its owner", () => {
    expect(canAddQuestions({ ...mine, is_sample: true }, "me")).toBe(false);
  });
});
