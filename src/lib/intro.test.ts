import { describe, expect, it } from "vitest";
import { shouldPlayIntro } from "./intro";

describe("shouldPlayIntro", () => {
  it("plays on the first visit", () => {
    expect(shouldPlayIntro({ alreadySeen: false, prefersReducedMotion: false })).toBe(true);
  });

  it("does not play again in the same visit", () => {
    expect(shouldPlayIntro({ alreadySeen: true, prefersReducedMotion: false })).toBe(false);
  });

  it("does not play for someone who asked for less motion", () => {
    expect(shouldPlayIntro({ alreadySeen: false, prefersReducedMotion: true })).toBe(false);
  });
});
