import { describe, expect, it } from "vitest";
import { GOO_WINDOW_MS, gooBlobs } from "./goo";
import { cutsceneFor } from "./sequences";

const average = (numbers: number[]) => numbers.reduce((sum, value) => sum + value, 0) / numbers.length;

describe("gooBlobs", () => {
  it("a hit splatters six drips and a dodge three", () => {
    expect(gooBlobs("full")).toHaveLength(6);
    expect(gooBlobs("light")).toHaveLength(3);
  });

  it("the light splatter is smaller than the full one", () => {
    const full = gooBlobs("full").map((blob) => blob.size);
    const light = gooBlobs("light").map((blob) => blob.size);
    expect(average(light)).toBeLessThan(average(full));
    expect(Math.max(...light)).toBeLessThan(Math.max(...full));
  });

  it.each(["full", "light"] as const)("every %s drip starts on the screen, in its upper half", (strength) => {
    for (const blob of gooBlobs(strength)) {
      expect(blob.leftPercent).toBeGreaterThan(0);
      expect(blob.leftPercent).toBeLessThan(100);
      expect(blob.topPercent).toBeGreaterThanOrEqual(0);
      expect(blob.topPercent).toBeLessThanOrEqual(40);
      expect(blob.size).toBeGreaterThan(0);
    }
  });

  it.each(["full", "light"] as const)("%s drips are spread out, not piled on each other", (strength) => {
    const lefts = gooBlobs(strength)
      .map((blob) => blob.leftPercent)
      .sort((a, b) => a - b);
    for (let index = 1; index < lefts.length; index++) {
      expect(lefts[index] - lefts[index - 1]).toBeGreaterThanOrEqual(10);
    }
  });

  it.each(["full", "light"] as const)("%s drips do not all start at the same moment", (strength) => {
    const delays = new Set(gooBlobs(strength).map((blob) => blob.delayMs));
    expect(delays.size).toBeGreaterThan(1);
  });

  it.each(["full", "light"] as const)("every %s drip has run off the screen by the end of the window", (strength) => {
    for (const blob of gooBlobs(strength)) {
      expect(blob.delayMs).toBeGreaterThanOrEqual(0);
      expect(blob.durationMs).toBeGreaterThan(0);
      expect(blob.delayMs + blob.durationMs).toBeLessThanOrEqual(GOO_WINDOW_MS);
    }
  });

  it("the window fits in what is left of the explosion scene after the goo appears", () => {
    // The drips are all gone before the scene ends, whether the knight was hit or dodged.
    for (const outcome of ["hurt", "dodge"] as const) {
      const scene = cutsceneFor(outcome, "slime", "enemy-falls", true);
      const gooStart = scene.steps.find((step) => step.action === "goo-splat")!.atMs;
      expect(gooStart + GOO_WINDOW_MS).toBeLessThanOrEqual(scene.totalMs);
    }
  });

  it("gives the same drips every time, so the server and the browser draw the same ones", () => {
    expect(gooBlobs("full")).toEqual(gooBlobs("full"));
    expect(gooBlobs("light")).toEqual(gooBlobs("light"));
  });
});
