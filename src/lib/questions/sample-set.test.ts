import { describe, expect, it } from "vitest";
import { cleanQuestions, refersToMissingContent } from "./questions";
import sampleSet from "./sample-set.json";
import { countByDifficulty, storedQuestionSchema } from "./sets";

const questions = sampleSet.questions.map((question) => storedQuestionSchema.parse(question));

describe("the sample set", () => {
  it("has a title and notes", () => {
    expect(sampleSet.title.trim()).not.toBe("");
    expect(sampleSet.notes.trim()).not.toBe("");
  });

  it("has 6 easy, 6 medium and 18 hard questions, like a finished dungeon", () => {
    expect(countByDifficulty(questions)).toEqual({ easy: 6, medium: 6, hard: 18 });
  });

  it("gives every question its own id", () => {
    expect(new Set(questions.map((question) => question.id)).size).toBe(questions.length);
  });

  it("passes the same checks as generated questions", () => {
    expect(cleanQuestions(sampleSet.questions)).toHaveLength(questions.length);
    expect(questions.filter(refersToMissingContent)).toEqual([]);
  });
});
