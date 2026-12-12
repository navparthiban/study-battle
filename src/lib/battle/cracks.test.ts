import { describe, expect, it } from "vitest";
import { CRACK_CENTER, CRACK_LINES, CRACK_VIEWBOX, crackPath } from "./cracks";

const allPoints = CRACK_LINES.flat();

describe("platform cracks", () => {
  it("has several cracks, each with at least two points", () => {
    expect(CRACK_LINES.length).toBeGreaterThanOrEqual(5);
    for (const line of CRACK_LINES) expect(line.length).toBeGreaterThanOrEqual(2);
  });

  it("keeps every point on the platform, so nothing is drawn off its edge", () => {
    for (const [x, y] of allPoints) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(CRACK_VIEWBOX.width);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(CRACK_VIEWBOX.height);
    }
  });

  it("starts every crack at the center or on a crack drawn before it, so none floats alone", () => {
    CRACK_LINES.forEach(([start], index) => {
      const atCenter = start[0] === CRACK_CENTER.x && start[1] === CRACK_CENTER.y;
      const onEarlierCrack = CRACK_LINES.slice(0, index)
        .flat()
        .some(([x, y]) => x === start[0] && y === start[1]);
      expect(atCenter || onEarlierCrack).toBe(true);
    });
  });

  it("spreads out to both ends of the platform, so a reveal from the middle looks like spreading", () => {
    const xs = allPoints.map(([x]) => x);
    expect(Math.min(...xs)).toBeLessThanOrEqual(CRACK_VIEWBOX.width * 0.25);
    expect(Math.max(...xs)).toBeGreaterThanOrEqual(CRACK_VIEWBOX.width * 0.75);
  });

  it("turns a crack into an SVG path that visits each point in order", () => {
    expect(crackPath([[60, 9], [54, 8], [50, 11]])).toBe("M60 9 L54 8 L50 11");
  });
});
