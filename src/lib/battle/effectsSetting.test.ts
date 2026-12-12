import { describe, expect, it } from "vitest";
import { parseEffectsSetting, shouldPlayCutscene } from "./effectsSetting";

describe("parseEffectsSetting", () => {
  it("is on when nothing has been saved yet", () => {
    expect(parseEffectsSetting(null)).toBe(true);
  });

  it("is off only when the saved value is 'off'", () => {
    expect(parseEffectsSetting("off")).toBe(false);
  });

  it("is on when the saved value is 'on'", () => {
    expect(parseEffectsSetting("on")).toBe(true);
  });

  it("is on when the saved value is junk", () => {
    expect(parseEffectsSetting("banana")).toBe(true);
    expect(parseEffectsSetting("")).toBe(true);
  });
});

describe("shouldPlayCutscene", () => {
  it("plays when effects are on and the device does not ask for less motion", () => {
    expect(shouldPlayCutscene({ effectsOn: true, prefersReducedMotion: false })).toBe(true);
  });

  it("does not play when effects are off", () => {
    expect(shouldPlayCutscene({ effectsOn: false, prefersReducedMotion: false })).toBe(false);
  });

  it("does not play when the device asks for less motion", () => {
    expect(shouldPlayCutscene({ effectsOn: true, prefersReducedMotion: true })).toBe(false);
  });

  it("does not play when both say no", () => {
    expect(shouldPlayCutscene({ effectsOn: false, prefersReducedMotion: true })).toBe(false);
  });
});
