/**
 * The art for each character: where its sprite sheet is and which frames make up
 * each animation. Kept apart from `settings.ts`, which holds the balance numbers.
 * Credits and licenses for every sheet are in `CREDITS.md`.
 *
 * A sheet is a grid of equal frames, numbered left to right, top to bottom.
 */

export type AnimationName = "idle" | "ready" | "attack" | "hurt" | "fall";

export type FrameClip = {
  /** Frame numbers on the sheet, in the order they play. */
  frames: number[];
  framesPerSecond: number;
  /**
   * A still pose that breathes: the rows from `splitRow` down (the legs) stay put while the
   * rows above (head, arms, chest) dip one art pixel and back.
   */
  breath?: { splitRow: number };
};

export type SpriteSheet = {
  /** Path under `public/`. */
  src: string;
  sheetWidth: number;
  sheetHeight: number;
  frameWidth: number;
  frameHeight: number;
  /** Which way the drawn character faces on the sheet, so the stage knows when to mirror it. */
  facesNaturally: "left" | "right";
  /** Added to the stage's whole-number pixel size, so a boss, or the nearer hero, can be drawn bigger. */
  extraScale: number;
  /** Empty pixel rows under the character's feet in each frame, so every character can stand on the same floor line. */
  feetGap: number;
  /** Where the sword is held in each frame, in pixels of the original art. A frame left out has no sword. */
  hand?: Record<number, { x: number; y: number }>;
  /** True when the drawn character already holds a weapon, so none is drawn on top. */
  framesShowWeapon?: boolean;
  /** An animation the sheet has no frames for is left out; the stage then plays it with movement alone. */
  clips: Partial<Record<AnimationName, FrameClip>> & { idle: FrameClip };
};

export type CharacterId = "hero" | "slime" | "zombie" | "skeleton" | "witch";

/** Every character except the knight: the ones you fight. */
export type EnemyId = Exclude<CharacterId, "hero">;

/** The three monsters share one layout: 32x32 frames in one row, ordered fall, hurt, idle, punch, walk. */
function monsterClips(fallFrames: number, hurtFrames: number): SpriteSheet["clips"] {
  const idleStart = fallFrames + hurtFrames;
  const range = (start: number, count: number) =>
    Array.from({ length: count }, (_, index) => start + index);
  return {
    fall: { frames: range(0, fallFrames), framesPerSecond: 8 },
    hurt: { frames: range(fallFrames, hurtFrames), framesPerSecond: 10 },
    idle: { frames: range(idleStart, 10), framesPerSecond: 8 },
    attack: { frames: range(idleStart + 10, 10), framesPerSecond: 14 },
  };
}

const MONSTERS = "/sprites/stealthix-animated-monsters";

export const CHARACTERS: Record<CharacterId, SpriteSheet> = {
  hero: {
    // The red-plume knight from zwonky's Knights sheet (16x16 frames, 8 per row): frame 0 stands
    // with arms down (the home page's idle), 2 is the fist-forward ready pose the battle scene
    // breathes in (frames 2, 6 and 7 are a walk cycle, so they are not looped), 4 is the punch
    // pose, 5 is defeated. The sheet has no weapon in any frame and no hurt frame,
    // so the sword is drawn on top (see SWORD) and hurt comes from a flash and shake.
    src: "/sprites/zwonky-knights/knights.png",
    sheetWidth: 128,
    sheetHeight: 80,
    frameWidth: 16,
    frameHeight: 16,
    facesNaturally: "right",
    extraScale: 1,
    feetGap: 0,
    framesShowWeapon: false,
    hand: { 0: { x: 12, y: 11 }, 2: { x: 12, y: 9 }, 4: { x: 14, y: 8 } },
    clips: {
      idle: { frames: [0], framesPerSecond: 1 },
      // Legs are rows 10-15 of the frame; everything above breathes.
      ready: { frames: [2], framesPerSecond: 1, breath: { splitRow: 10 } },
      attack: { frames: [4], framesPerSecond: 1 },
      fall: { frames: [5], framesPerSecond: 1 },
    },
  },
  // The slime sheet has movement frames only, so its attack, hurt and fall come from motion on the stage.
  slime: {
    src: "/sprites/stealthix-animated-slimes/Slime_Medium_Green.png",
    sheetWidth: 128,
    sheetHeight: 128,
    frameWidth: 32,
    frameHeight: 32,
    facesNaturally: "left",
    extraScale: 0,
    feetGap: 11,
    clips: { idle: { frames: [12, 13, 14, 15], framesPerSecond: 5 } },
  },
  zombie: {
    src: `${MONSTERS}/zombie.png`,
    sheetWidth: 1280,
    sheetHeight: 32,
    frameWidth: 32,
    frameHeight: 32,
    facesNaturally: "right",
    extraScale: 0,
    feetGap: 9,
    clips: monsterClips(5, 5),
  },
  skeleton: {
    src: `${MONSTERS}/skeleton.png`,
    sheetWidth: 1248,
    sheetHeight: 32,
    frameWidth: 32,
    frameHeight: 32,
    facesNaturally: "right",
    extraScale: 0,
    feetGap: 9,
    clips: monsterClips(6, 4),
  },
  witch: {
    src: `${MONSTERS}/witch.png`,
    sheetWidth: 1280,
    sheetHeight: 32,
    frameWidth: 32,
    frameHeight: 32,
    facesNaturally: "right",
    extraScale: 2,
    feetGap: 9,
    clips: monsterClips(6, 4),
  },
};

/**
 * The knight's sword: one icon from Shade's weapon sheet (16x16 icons, 24 per row), drawn over his
 * hand. The icon is drawn with its blade up and to the left, so it is mirrored for a knight facing
 * right; `grip` is where the handle ends up after mirroring.
 */
export const SWORD = {
  src: "/sprites/shade-weapon-icons/steel-weapons.png",
  sheetWidth: 384,
  sheetHeight: 320,
  iconSize: 16,
  columns: 24,
  iconNumber: 27,
  grip: { x: 2, y: 13 },
  /**
   * Where the handle lies once the knight has fallen, in pixels of his sprite's frame: on the
   * floor just past his boots (frame 5 lies along the bottom six rows), blade pointing away from him.
   */
  resting: { x: 14, y: 14 },
};

/** Where the sword's icon sits on its sheet, in pixels of the original art. */
export function swordFramePosition() {
  return {
    x: (SWORD.iconNumber % SWORD.columns) * SWORD.iconSize,
    y: Math.floor(SWORD.iconNumber / SWORD.columns) * SWORD.iconSize,
  };
}

/** Where a frame sits on its sheet, in pixels of the original art. */
export function framePosition(sheet: SpriteSheet, frameNumber: number) {
  const columns = Math.floor(sheet.sheetWidth / sheet.frameWidth);
  return {
    x: (frameNumber % columns) * sheet.frameWidth,
    y: Math.floor(frameNumber / columns) * sheet.frameHeight,
  };
}

/** How many frames the sheet holds, for checking that no clip points past the end. */
export function frameCount(sheet: SpriteSheet) {
  return (
    Math.floor(sheet.sheetWidth / sheet.frameWidth) *
    Math.floor(sheet.sheetHeight / sheet.frameHeight)
  );
}
