/**
 * The arms the Witch summons out of the knight's platform. Offsets and heights are art pixels,
 * which the stage scales by its pixel size, so the arms follow the knight at every screen width.
 * Nothing here is random, so the server and the browser draw the same arms.
 */

export type GraspingArm = {
  /** The arm's center, in art pixels from the knight's center. Negative is to his left. */
  offset: number;
  /** Which side of him it is on. It leans the other way, toward him, when it grabs. */
  side: "left" | "right";
  /** How many art pixels of it show above the platform once it has risen. */
  height: number;
  /** How far it leans toward him when it closes on him. On a dodge it leans further, onto his empty spot. */
  leanDegrees: number;
};

/** The size of one arm's drawing: an open hand, its fingers splayed, on a forearm. */
export const ARM_ART = { width: 7, height: 13 };

/**
 * How long the arms take from the first one breaking the surface to the last one gone
 * (`fx-grasping-arm` in globals.css). They close on the knight 250 ms in. The summon scene is
 * built to last at least this long after the arms start (a test checks it).
 */
export const ARMS_WINDOW_MS = 950;

/** The arms are fully back under the platform this long after they start (90% of the trip). */
export const ARMS_GONE_MS = 860;

/** Two tall arms beside him and two shorter ones in front of his legs. */
export const GRASPING_ARMS: GraspingArm[] = [
  { offset: -9, side: "left", height: 13, leanDegrees: 24 },
  { offset: -4, side: "left", height: 9, leanDegrees: 10 },
  { offset: 4, side: "right", height: 9, leanDegrees: 10 },
  { offset: 9, side: "right", height: 13, leanDegrees: 24 },
];
