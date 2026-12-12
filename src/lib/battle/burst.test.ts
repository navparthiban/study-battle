import { describe, expect, it } from "vitest";
import { burstBits } from "./burst";

describe("burstBits", () => {
  it("makes the number of bits asked for", () => {
    expect(burstBits(8, 10)).toHaveLength(8);
    expect(burstBits(14, 16)).toHaveLength(14);
  });

  it("sends every bit somewhere different, so it looks like an explosion and not a pile", () => {
    const bits = burstBits(8, 10);
    const spots = new Set(bits.map((bit) => `${bit.dx},${bit.dy}`));
    expect(spots.size).toBe(bits.length);
  });

  it("sends bits out in every direction, with none left at the center", () => {
    const bits = burstBits(8, 10);
    expect(bits.some((bit) => bit.dx < 0)).toBe(true);
    expect(bits.some((bit) => bit.dx > 0)).toBe(true);
    expect(bits.some((bit) => bit.dy < 0)).toBe(true);
    expect(bits.some((bit) => bit.dy > 0)).toBe(true);
    expect(bits.every((bit) => bit.dx !== 0 || bit.dy !== 0)).toBe(true);
  });

  it("keeps every bit within the spread asked for, in whole art pixels", () => {
    for (const bit of burstBits(12, 10)) {
      expect(Number.isInteger(bit.dx)).toBe(true);
      expect(Number.isInteger(bit.dy)).toBe(true);
      // The spread, plus the one pixel every bit is lifted and up to half a pixel of rounding each way.
      expect(Math.hypot(bit.dx, bit.dy)).toBeLessThanOrEqual(10 + 2);
    }
  });

  it("gives the same bits every time, so the page renders the same on the server and in the browser", () => {
    expect(burstBits(8, 10)).toEqual(burstBits(8, 10));
  });

  it("gives some bits a bigger size than others", () => {
    const sizes = new Set(burstBits(8, 10).map((bit) => bit.size));
    expect(sizes.size).toBeGreaterThan(1);
  });
});
