/**
 * Where the Slime's goo lands on the screen after it explodes, and how it drips off. Positions are
 * percentages of the stage, so they follow its size; sizes are art pixels, which the stage scales
 * by its pixel size. Nothing here is random, so the server and the browser draw the same drips.
 */

export type GooBlob = {
  /** The splat's center, across the stage, as a percentage of its width. */
  leftPercent: number;
  /** The splat's center, down the stage, as a percentage of its height. Always in the upper half. */
  topPercent: number;
  /** The splat's width in art pixels. */
  size: number;
  /** How long after the goo appears this one lands. */
  delayMs: number;
  /** How long it takes, from landing, to hold and then slide off the bottom of the stage. */
  durationMs: number;
};

/**
 * How long the goo lasts from when it first appears, the latest drip included. The explosion scene
 * is built to be at least this much longer than the moment the goo appears (a test checks it).
 */
export const GOO_WINDOW_MS = 700;

const DRIP_MS = 500;

/** A hit: six drips, in a loose row across the stage, landing at different moments. */
const FULL_GOO: GooBlob[] = [
  { leftPercent: 12, topPercent: 8, size: 7, delayMs: 0, durationMs: DRIP_MS },
  { leftPercent: 27, topPercent: 22, size: 5, delayMs: 60, durationMs: DRIP_MS },
  { leftPercent: 43, topPercent: 10, size: 8, delayMs: 120, durationMs: DRIP_MS },
  { leftPercent: 58, topPercent: 28, size: 6, delayMs: 30, durationMs: DRIP_MS },
  { leftPercent: 73, topPercent: 14, size: 7, delayMs: 90, durationMs: DRIP_MS },
  { leftPercent: 88, topPercent: 24, size: 5, delayMs: 150, durationMs: DRIP_MS },
];

/** A dodge: the blast still splashes a little, so three smaller drips. */
const LIGHT_GOO: GooBlob[] = [
  { leftPercent: 22, topPercent: 10, size: 4, delayMs: 0, durationMs: DRIP_MS },
  { leftPercent: 52, topPercent: 20, size: 4, delayMs: 80, durationMs: DRIP_MS },
  { leftPercent: 80, topPercent: 12, size: 3, delayMs: 140, durationMs: DRIP_MS },
];

export function gooBlobs(strength: "full" | "light"): GooBlob[] {
  return strength === "full" ? FULL_GOO : LIGHT_GOO;
}
