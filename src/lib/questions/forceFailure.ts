import type { QuestionProvider } from "./generate";

/**
 * True when a developer has set FORCE_AI_FAILURE=1 to see how the app looks when
 * every model is down. It never applies to a production build, which includes every
 * Vercel deploy (preview or production), so it cannot affect classmates.
 */
export function isAiFailureForced(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.FORCE_AI_FAILURE === "1" && env.NODE_ENV !== "production";
}

/** Stands in for a real model and always fails, so the usual "every model failed" path runs. */
export function forcedFailureProvider(provider: QuestionProvider): QuestionProvider {
  return {
    ...provider,
    generate: async () => {
      throw new Error("forced by FORCE_AI_FAILURE");
    },
  };
}
