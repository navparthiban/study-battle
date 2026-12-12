/**
 * Where the bits of a burst fly: the Slime bursts into green bits, and the boss shatters into
 * purple ones. Positions are whole art pixels from the center of the character, so the stage can
 * scale them with its pixel size. Nothing here is random, so the server and the browser draw the
 * same bits.
 */

export type BurstBit = {
  /** How far right (positive) or left the bit ends up, in art pixels. */
  dx: number;
  /** How far down (positive) or up the bit ends up, in art pixels. */
  dy: number;
  /** Width and height of the bit, in art pixels. */
  size: number;
};

/**
 * `count` bits spread evenly around a circle, alternately at the full `spread` and at 60% of it so
 * the burst is not a neat ring. They sit one pixel higher than a true circle, because things
 * thrown up in a burst are in the air a moment longer than things thrown down.
 */
export function burstBits(count: number, spread: number): BurstBit[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (2 * Math.PI * index) / count;
    const reach = index % 2 === 0 ? spread : spread * 0.6;
    return {
      dx: Math.round(Math.cos(angle) * reach),
      dy: Math.round(Math.sin(angle) * reach) - 1,
      size: index % 3 === 0 ? 3 : 2,
    };
  });
}
