import type { ProviderAttempt } from "./generate";

/** Why a background batch could not be written. */
export type BatchFailure = "ai-busy" | "notes-ran-out";

/** "notes-ran-out" if any model answered with too few usable questions; otherwise "ai-busy". */
export function batchFailureReason(attempts: ProviderAttempt[]): BatchFailure {
  return attempts.some((attempt) => attempt.outcome === "too few questions")
    ? "notes-ran-out"
    : "ai-busy";
}

/** Which note the status box shows under the question counts. */
export type StatusNote = "none" | "ai-busy" | "notes-ran-out" | "all-ready";

/** Picks the note: busy beats notes-ran-out, and nothing shows while a batch is being written. */
export function statusNote(state: {
  isWriting: boolean;
  failures: BatchFailure[];
  hasBatchesToWrite: boolean;
}): StatusNote {
  if (state.isWriting) return "none";
  if (state.failures.includes("ai-busy")) return "ai-busy";
  if (state.failures.length > 0) return "notes-ran-out";
  if (state.hasBatchesToWrite) return "all-ready";
  return "none";
}
