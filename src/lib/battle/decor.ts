/**
 * The pieces hung on the battle scene's wall, cut from stealthix's Horror Fantasy Assets sheet
 * (CC0, see CREDITS.md). Rectangles are in the sheet's own pixels; placements are percentages of
 * the scene, so the same layout works at every stage size. Pieces sit behind the info boxes and
 * the fighters.
 */

export const DECOR_SHEET = {
  src: "/sprites/stealthix-horror-fantasy/spritesheet.png",
  width: 160,
  height: 128,
};

/** The wall takes the top 56% of the scene; the floor starts there (`pixel-scene` in globals.css). */
export const WALL_HEIGHT_PERCENT = 56;

type Horizontal = { left: number } | { right: number };
/** Hung on the wall from its top edge, or set on the floor by its bottom edge. */
type Vertical = { top: number } | { bottom: number };

export type DecorPiece = {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  placement: Horizontal & Vertical;
  /** Left out on phones, where the wall is too narrow for it to sit apart from the window. */
  wideScreensOnly?: boolean;
};

const STANDS_ON_FLOOR = 100 - WALL_HEIGHT_PERCENT;

export const DECOR_PIECES: DecorPiece[] = [
  { name: "arched window", x: 102, y: 1, width: 21, height: 30, placement: { left: 53, top: 3 } },
  {
    name: "candelabra",
    x: 138,
    y: 43,
    width: 13,
    height: 14,
    placement: { right: 16, top: 8 },
    wideScreensOnly: true,
  },
  {
    name: "grandfather clock",
    x: 138,
    y: 0,
    width: 12,
    height: 32,
    placement: { right: 1, bottom: STANDS_ON_FLOOR },
  },
];

/**
 * Blood on the home page banner (Navin asked for "a medium level of blood"): streaks running down
 * from the top of the wall near each side, clear of the title box in the middle, and a splat on
 * the floor in the gap between the knight and the Slime.
 */
export const BANNER_BLOOD: DecorPiece[] = [
  { name: "floor splat", x: 1, y: 14, width: 30, height: 17, placement: { left: 43, bottom: 8 } },
];

/** The red of the sheet's blood, so streaks drawn in code match the splat. */
export const BLOOD_COLOR = "#9e2835";
/** A darker red for the streaks' shaded side. */
export const BLOOD_SHADE = "#6b1a24";

export type BloodStreak = {
  name: string;
  /** Distance from a side edge, in percent of the scene's width. */
  placement: Horizontal;
  /** How far the streak runs down from the top edge, in art pixels. */
  length: number;
};

export const BANNER_STREAKS: BloodStreak[] = [
  { name: "left outer streak", placement: { left: 4 }, length: 22 },
  { name: "left inner streak", placement: { left: 9 }, length: 12 },
  { name: "left third streak", placement: { left: 13 }, length: 17 },
  { name: "right inner streak", placement: { right: 12 }, length: 15 },
  { name: "right outer streak", placement: { right: 6 }, length: 25 },
];
