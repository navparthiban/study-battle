import { describe, expect, it } from "vitest";

import { knightPlatformRightEdge, playerBoxLeftEdge, swordRightEdge } from "./stageLayout";

describe("battle stage layout", () => {
  it.each([
    ["a phone", 360],
    ["a large phone", 430],
    ["a laptop", 1330],
  ])("keeps the knight's platform out from under the HP box on %s", (_device, sceneWidth) => {
    expect(knightPlatformRightEdge(sceneWidth)).toBeLessThanOrEqual(playerBoxLeftEdge(sceneWidth));
  });

  // The scene is narrower than the screen: a 375 px phone leaves a scene about 320 px wide.
  it.each([300, 320, 340, 360, 390])(
    "keeps the knight's sword out of the HP box on a %i px wide phone scene",
    (sceneWidth) => {
      expect(swordRightEdge(sceneWidth, true)).toBeLessThanOrEqual(playerBoxLeftEdge(sceneWidth));
    },
  );

  it("keeps the knight's sword out of the HP box on a laptop", () => {
    expect(swordRightEdge(1330, false)).toBeLessThanOrEqual(playerBoxLeftEdge(1330));
  });
});
