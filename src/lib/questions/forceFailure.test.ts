import { describe, expect, it } from "vitest";
import { forcedFailureProvider, isAiFailureForced } from "./forceFailure";
import { AllProvidersFailedError, generateQuestions } from "./generate";

describe("isAiFailureForced", () => {
  it("is on only when FORCE_AI_FAILURE is 1 and this is not a production build", () => {
    expect(isAiFailureForced({ FORCE_AI_FAILURE: "1", NODE_ENV: "development" })).toBe(true);
    expect(isAiFailureForced({ FORCE_AI_FAILURE: "1", NODE_ENV: "test" })).toBe(true);
  });

  it("is off when the variable is missing or not exactly 1", () => {
    expect(isAiFailureForced({ NODE_ENV: "development" })).toBe(false);
    expect(isAiFailureForced({ FORCE_AI_FAILURE: "0", NODE_ENV: "development" })).toBe(false);
    expect(isAiFailureForced({ FORCE_AI_FAILURE: "true", NODE_ENV: "development" })).toBe(false);
  });

  it("is always off in a production build, even if the variable is set", () => {
    expect(isAiFailureForced({ FORCE_AI_FAILURE: "1", NODE_ENV: "production" })).toBe(false);
  });
});

describe("forcedFailureProvider", () => {
  it("makes generateQuestions fail the same way a real outage does, naming each model", async () => {
    const working = {
      name: "model-a",
      generate: async () => ({ reply: { questions: [] } }),
    };
    const providers = [working, { ...working, name: "model-b" }].map(forcedFailureProvider);

    const failure = await generateQuestions("some notes", providers).catch((error) => error);

    expect(failure).toBeInstanceOf(AllProvidersFailedError);
    expect(failure.attempts.map((attempt: { model: string }) => attempt.model)).toEqual([
      "model-a",
      "model-b",
    ]);
    expect(failure.attempts[0]).toMatchObject({
      outcome: "failed",
      detail: "forced by FORCE_AI_FAILURE",
    });
  });
});
