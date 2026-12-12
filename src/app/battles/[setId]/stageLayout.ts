import { CHARACTERS, SWORD } from "@/lib/battle/sprites";

/** The hero frame he stands in while he waits (the one he breathes in). */
const KNIGHT_READY_FRAME = 2;

/** Where the knight's platform and the player's HP box sit in the battle scene. */
export const KNIGHT_PLATFORM = { leftPercent: 2, widthPercent: 46 };
export const PLAYER_BOX = { rightPx: 12, widthPercent: 46 };

/**
 * How far left, as a percent of the scene's width, the knight stands from the middle of his
 * platform on phones. Without it his sword reaches over the HP box when the scene is narrow.
 */
export const KNIGHT_PHONE_SHIFT_PERCENT = 5;

/** Whole screen pixels per art pixel: the stage uses the small size below the `sm` breakpoint. */
export const PIXEL_SIZE = { phone: 4, wide: 6 };

/**
 * The x position, in pixels, of the right edge of the knight's sword while he stands ready. It
 * counts the whole 16-pixel sword icon, so it is a little past the real tip.
 */
export function swordRightEdge(sceneWidth: number, isPhone: boolean): number {
  const hero = CHARACTERS.hero;
  const artPixel = (isPhone ? PIXEL_SIZE.phone : PIXEL_SIZE.wide) + hero.extraScale;
  const platformCenter = (sceneWidth * (KNIGHT_PLATFORM.leftPercent + KNIGHT_PLATFORM.widthPercent / 2)) / 100;
  const shift = isPhone ? (sceneWidth * KNIGHT_PHONE_SHIFT_PERCENT) / 100 : 0;
  const knightLeft = platformCenter - shift - (hero.frameWidth * artPixel) / 2;
  const iconLeft = knightLeft + (hero.hand![KNIGHT_READY_FRAME].x - SWORD.grip.x) * artPixel;
  return iconLeft + SWORD.iconSize * artPixel;
}

/** The x position, in pixels, where the knight's platform ends. */
export function knightPlatformRightEdge(sceneWidth: number): number {
  return (sceneWidth * (KNIGHT_PLATFORM.leftPercent + KNIGHT_PLATFORM.widthPercent)) / 100;
}

/** The x position, in pixels, where the player's HP box begins. */
export function playerBoxLeftEdge(sceneWidth: number): number {
  return sceneWidth - PLAYER_BOX.rightPx - (sceneWidth * PLAYER_BOX.widthPercent) / 100;
}
