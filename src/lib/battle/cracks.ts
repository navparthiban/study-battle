/**
 * The cracks that spread across the boss's platform when she is beaten. Each crack is a zig-zag
 * line of points in a box 120 wide and 20 tall, which the stage stretches over the oval platform.
 * The middle of the box is under the Witch's feet; cracks run out from there to both ends, and
 * the later ones branch off the earlier ones.
 */

export type CrackPoint = [x: number, y: number];

export const CRACK_VIEWBOX = { width: 120, height: 20 };

/** Where the cracks start: right under the Witch. */
export const CRACK_CENTER = { x: 60, y: 9 };

export const CRACK_LINES: CrackPoint[][] = [
  // Two long cracks, one running to each end of the platform
  [[60, 9], [54, 8], [50, 11], [43, 10], [38, 13], [30, 12], [24, 15]],
  [[60, 9], [66, 11], [71, 9], [78, 12], [84, 11], [92, 14], [98, 13]],
  // Branches off those two
  [[54, 8], [52, 4], [47, 3]],
  [[71, 9], [74, 5], [80, 4]],
  [[43, 10], [41, 15], [36, 17]],
  [[84, 11], [86, 16], [91, 17]],
  // One straight down from under her feet
  [[60, 9], [58, 14], [60, 18]],
];

/** An SVG path that visits the points of one crack in order. */
export function crackPath(line: CrackPoint[]): string {
  return line.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`).join(" ");
}
