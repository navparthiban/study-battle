import { describe, expect, it } from "vitest";
import {
  BANNER_BLOOD,
  BANNER_STREAKS,
  DECOR_PIECES,
  DECOR_SHEET,
  WALL_HEIGHT_PERCENT,
} from "./decor";

const LISTS = { "battle wall": DECOR_PIECES, "home banner": BANNER_BLOOD };

describe.each(Object.entries(LISTS))("decor on the %s", (_, pieces) => {
  it("cuts every piece from inside the decor sheet", () => {
    for (const piece of pieces) {
      expect(piece.x, piece.name).toBeGreaterThanOrEqual(0);
      expect(piece.y, piece.name).toBeGreaterThanOrEqual(0);
      expect(piece.x + piece.width, piece.name).toBeLessThanOrEqual(DECOR_SHEET.width);
      expect(piece.y + piece.height, piece.name).toBeLessThanOrEqual(DECOR_SHEET.height);
    }
  });

  it("places every piece inside the scene: hung on the wall or set on the floor", () => {
    for (const { name, placement } of pieces) {
      const horizontal = "left" in placement ? placement.left : placement.right;
      expect(horizontal, name).toBeGreaterThanOrEqual(0);
      expect(horizontal, name).toBeLessThan(100);
      if ("top" in placement) {
        expect(placement.top, name).toBeGreaterThanOrEqual(0);
        expect(placement.top, name).toBeLessThan(WALL_HEIGHT_PERCENT);
      } else {
        expect(placement.bottom, name).toBeGreaterThanOrEqual(0);
        expect(placement.bottom, name).toBeLessThanOrEqual(100 - WALL_HEIGHT_PERCENT);
      }
    }
  });

  it("gives every piece its own name", () => {
    const names = pieces.map((piece) => piece.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("blood streaks on the home banner", () => {
  it("run down near the sides, clear of the title box, so the title stays easy to read", () => {
    // The title box is centred at the top; even on a phone it stays between about 18% and 82%.
    expect(BANNER_STREAKS.length).toBeGreaterThan(0);
    for (const { name, placement } of BANNER_STREAKS) {
      const fromEdge = "left" in placement ? placement.left : placement.right;
      expect(fromEdge, name).toBeGreaterThanOrEqual(0);
      expect(fromEdge, name).toBeLessThanOrEqual(14);
    }
  });

  it("stay on the wall instead of running onto the floor", () => {
    // The banner's wall is about 40 art pixels tall at its largest pixel size.
    for (const { name, length } of BANNER_STREAKS) {
      expect(length, name).toBeGreaterThan(0);
      expect(length, name).toBeLessThan(40);
    }
  });
});
