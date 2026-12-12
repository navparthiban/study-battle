import { describe, expect, it } from "vitest";
import {
  KNIGHT_PHONE_SHIFT_PERCENT,
  KNIGHT_PLATFORM,
  PIXEL_SIZE,
} from "@/app/battles/[setId]/stageLayout";
import { ARM_ART, ARMS_GONE_MS, ARMS_WINDOW_MS, GRASPING_ARMS } from "./arms";
import { cutsceneFor } from "./sequences";

describe("GRASPING_ARMS", () => {
  it("has two arms on each side of the knight, mirrored", () => {
    const left = GRASPING_ARMS.filter((arm) => arm.side === "left");
    const right = GRASPING_ARMS.filter((arm) => arm.side === "right");
    expect(left).toHaveLength(2);
    expect(right).toHaveLength(2);
    expect(left.map((arm) => -arm.offset).sort()).toEqual(right.map((arm) => arm.offset).sort());
  });

  it("puts each arm on its own side of him, so leaning inward closes on him", () => {
    for (const arm of GRASPING_ARMS) {
      if (arm.side === "left") expect(arm.offset).toBeLessThan(0);
      else expect(arm.offset).toBeGreaterThan(0);
      expect(arm.leanDegrees).toBeGreaterThan(0);
    }
  });

  it("no arm rises higher than it is drawn, and each shows at least its hand", () => {
    for (const arm of GRASPING_ARMS) {
      expect(arm.height).toBeLessThanOrEqual(ARM_ART.height);
      expect(arm.height).toBeGreaterThanOrEqual(6);
    }
  });

  it.each([
    [300, true],
    [340, true],
    [390, true],
    [640, false],
    [1100, false],
  ])("every arm comes up through the platform, not the floor beside it (scene %i px wide)", (sceneWidth, isPhone) => {
    const artPixel = isPhone ? PIXEL_SIZE.phone : PIXEL_SIZE.wide;
    const platformLeft = (sceneWidth * KNIGHT_PLATFORM.leftPercent) / 100;
    const platformRight = platformLeft + (sceneWidth * KNIGHT_PLATFORM.widthPercent) / 100;
    const shift = isPhone ? (sceneWidth * KNIGHT_PHONE_SHIFT_PERCENT) / 100 : 0;
    const knightCenter = (platformLeft + platformRight) / 2 - shift;
    for (const arm of GRASPING_ARMS) {
      const armCenter = knightCenter + arm.offset * artPixel;
      expect(armCenter - (ARM_ART.width / 2) * artPixel).toBeGreaterThanOrEqual(platformLeft);
      expect(armCenter + (ARM_ART.width / 2) * artPixel).toBeLessThanOrEqual(platformRight);
    }
  });

  it.each(["dodge", "hurt"] as const)("the arms have sunk back before the scene ends (%s)", (outcome) => {
    const scene = cutsceneFor(outcome, "witch", "none", true);
    const armsStart = scene.steps.find((step) => step.action === "grasping-arms")!.atMs;
    expect(armsStart + ARMS_WINDOW_MS).toBeLessThanOrEqual(scene.totalMs);
  });

  it("on a dodge the knight lands only after the arms are out of sight, never on the closed hands", () => {
    // His leap takes 0.8 s from when it starts (fx-knight-leap-up in globals.css).
    const scene = cutsceneFor("dodge", "witch", "none", true);
    const startOf = (action: string) => scene.steps.find((step) => step.action === action)!.atMs;
    expect(ARMS_GONE_MS).toBeLessThanOrEqual(ARMS_WINDOW_MS);
    expect(startOf("leap-up") + 800).toBeGreaterThanOrEqual(startOf("grasping-arms") + ARMS_GONE_MS);
  });
});
