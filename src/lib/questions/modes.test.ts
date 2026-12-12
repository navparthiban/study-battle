import { describe, expect, it } from "vitest";
import { batchPlanFor, describeCounts, DUNGEON_MODES, parseMode, singleLevelOf } from "./modes";

describe("describeCounts", () => {
  const counts = { easy: 6, medium: 6, hard: 18 };

  it("normal lists every level", () => {
    expect(describeCounts(counts, "normal")).toBe("6 easy · 6 medium · 18 hard");
  });

  it("a single-level mode lists only its own level, even when others are not zero", () => {
    expect(describeCounts({ easy: 12, medium: 3, hard: 1 }, "easy")).toBe("12 easy");
    expect(describeCounts({ easy: 3, medium: 12, hard: 1 }, "medium")).toBe("12 medium");
    expect(describeCounts({ easy: 3, medium: 1, hard: 12 }, "hard")).toBe("12 hard");
  });
});

describe("batchPlanFor", () => {
  it("normal is easy first, then medium and three hard", () => {
    expect(batchPlanFor("normal")).toEqual({
      first: "easy",
      later: ["medium", "hard", "hard", "hard"],
    });
  });

  it("a single-level mode writes four more batches of that level after the first", () => {
    expect(batchPlanFor("easy")).toEqual({ first: "easy", later: ["easy", "easy", "easy", "easy"] });
    expect(batchPlanFor("medium")).toEqual({
      first: "medium",
      later: ["medium", "medium", "medium", "medium"],
    });
    expect(batchPlanFor("hard")).toEqual({ first: "hard", later: ["hard", "hard", "hard", "hard"] });
  });
});

describe("singleLevelOf", () => {
  it("is null for normal and the level for the others", () => {
    expect(singleLevelOf("normal")).toBeNull();
    expect(singleLevelOf("easy")).toBe("easy");
    expect(singleLevelOf("medium")).toBe("medium");
    expect(singleLevelOf("hard")).toBe("hard");
  });
});

describe("parseMode", () => {
  it("accepts the four modes", () => {
    for (const mode of DUNGEON_MODES) expect(parseMode(mode)).toBe(mode);
  });

  it("rejects anything else", () => {
    for (const raw of ["nightmare", "", "Easy", 3, null, undefined]) {
      expect(parseMode(raw)).toBeNull();
    }
  });
});
