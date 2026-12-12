import { describe, expect, it } from "vitest";
import { startRoomFromQuery } from "./startRoom";

describe("startRoomFromQuery", () => {
  it("counts rooms from 1, so ?room=3 is the third room", () => {
    expect(startRoomFromQuery("1", { isProduction: false })).toBe(0);
    expect(startRoomFromQuery("3", { isProduction: false })).toBe(2);
    expect(startRoomFromQuery("4", { isProduction: false })).toBe(3);
  });

  it("starts in the first room when the number is missing, not a number, or outside the dungeon", () => {
    for (const value of [undefined, "", "abc", "2.5", "0", "-1", "5", "99", ["2", "3"]]) {
      expect(startRoomFromQuery(value, { isProduction: false })).toBe(0);
    }
  });

  it("is ignored in a production build, so players cannot skip ahead", () => {
    expect(startRoomFromQuery("3", { isProduction: true })).toBe(0);
  });
});
