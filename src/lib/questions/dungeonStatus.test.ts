import { describe, expect, it } from "vitest";
import { batchFailureReason, statusNote } from "./dungeonStatus";
import type { ProviderAttempt } from "./generate";

function attempt(outcome: ProviderAttempt["outcome"]): ProviderAttempt {
  return { model: "test-model", milliseconds: 100, outcome };
}

describe("batchFailureReason", () => {
  it("says the AI was busy when every model failed", () => {
    expect(batchFailureReason([attempt("failed"), attempt("failed")])).toBe("ai-busy");
  });

  it("says the AI was busy when there are no attempts", () => {
    expect(batchFailureReason([])).toBe("ai-busy");
  });

  it("says the notes ran out when any model answered with too few questions", () => {
    const attempts = [attempt("failed"), attempt("too few questions"), attempt("failed")];
    expect(batchFailureReason(attempts)).toBe("notes-ran-out");
  });

  it("says the AI was busy when models only gave a bad format", () => {
    expect(batchFailureReason([attempt("bad format")])).toBe("ai-busy");
  });
});

describe("statusNote", () => {
  it("shows nothing while a batch is being written, even with failures", () => {
    expect(
      statusNote({ isWriting: true, failures: ["ai-busy"], hasBatchesToWrite: true }),
    ).toBe("none");
  });

  it("shows the busy note when any failure is ai-busy", () => {
    expect(
      statusNote({
        isWriting: false,
        failures: ["notes-ran-out", "ai-busy", "notes-ran-out"],
        hasBatchesToWrite: true,
      }),
    ).toBe("ai-busy");
  });

  it("shows the notes-ran-out note when every failure is notes-ran-out", () => {
    expect(
      statusNote({
        isWriting: false,
        failures: ["notes-ran-out", "notes-ran-out"],
        hasBatchesToWrite: true,
      }),
    ).toBe("notes-ran-out");
  });

  it("shows all-ready when batches were written without failures", () => {
    expect(statusNote({ isWriting: false, failures: [], hasBatchesToWrite: true })).toBe(
      "all-ready",
    );
  });

  it("shows nothing when there was nothing to write and nothing failed", () => {
    expect(statusNote({ isWriting: false, failures: [], hasBatchesToWrite: false })).toBe("none");
  });
});
