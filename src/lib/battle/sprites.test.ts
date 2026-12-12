import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BATTLE_SETTINGS } from "./settings";
import {
  CHARACTERS,
  frameCount,
  framePosition,
  SWORD,
  swordFramePosition,
  type CharacterId,
} from "./sprites";

const characterIds = Object.keys(CHARACTERS) as CharacterId[];

/** Reads a PNG's width and height from its header, so the test needs no image library. */
function pngSize(publicPath: string) {
  const bytes = readFileSync(`public${publicPath}`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe("the characters' sprite sheets", () => {
  it.each(characterIds)("%s: the sheet file exists and is the size the config says", (id) => {
    const sheet = CHARACTERS[id];
    expect(pngSize(sheet.src)).toEqual({ width: sheet.sheetWidth, height: sheet.sheetHeight });
  });

  it.each(characterIds)("%s: the sheet divides into whole frames", (id) => {
    const sheet = CHARACTERS[id];
    expect(sheet.sheetWidth % sheet.frameWidth).toBe(0);
    expect(sheet.sheetHeight % sheet.frameHeight).toBe(0);
  });

  it.each(characterIds)("%s: every clip points at frames that are on the sheet", (id) => {
    const sheet = CHARACTERS[id];
    for (const clip of Object.values(sheet.clips)) {
      expect(clip.frames.length).toBeGreaterThan(0);
      for (const frame of clip.frames) {
        expect(frame).toBeGreaterThanOrEqual(0);
        expect(frame).toBeLessThan(frameCount(sheet));
      }
    }
  });

  it.each(characterIds)("%s: the extra scale is a whole number", (id) => {
    expect(Number.isInteger(CHARACTERS[id].extraScale)).toBe(true);
  });

  it.each(characterIds)("%s: the gap under the feet fits inside a frame", (id) => {
    const { feetGap, frameHeight } = CHARACTERS[id];
    expect(Number.isInteger(feetGap)).toBe(true);
    expect(feetGap).toBeGreaterThanOrEqual(0);
    expect(feetGap).toBeLessThan(frameHeight);
  });
});

describe("the knight's sword", () => {
  it("is on a sword sheet file of the size the config says", () => {
    expect(pngSize(SWORD.src)).toEqual({ width: SWORD.sheetWidth, height: SWORD.sheetHeight });
  });

  it("uses an icon that is on the sheet", () => {
    const { x, y } = swordFramePosition();
    expect(x + SWORD.iconSize).toBeLessThanOrEqual(SWORD.sheetWidth);
    expect(y + SWORD.iconSize).toBeLessThanOrEqual(SWORD.sheetHeight);
  });

  it("is held only in frames where the config says where the hand is, and those are on the sheet", () => {
    const hero = CHARACTERS.hero;
    const hand = hero.hand ?? {};
    expect(Object.keys(hand).length).toBeGreaterThan(0);
    for (const [frame, position] of Object.entries(hand)) {
      expect(Number(frame)).toBeLessThan(frameCount(hero));
      expect(position.x).toBeGreaterThanOrEqual(0);
      expect(position.x).toBeLessThan(hero.frameWidth);
      expect(position.y).toBeGreaterThanOrEqual(0);
      expect(position.y).toBeLessThan(hero.frameHeight);
    }
  });

  it("is only drawn on a hero whose frames show no weapon of their own", () => {
    expect(CHARACTERS.hero.framesShowWeapon).toBe(false);
  });
});

describe("the knight's breathing idle", () => {
  const hero = CHARACTERS.hero;

  it("has a ready pose clip for the battle scene", () => {
    expect(hero.clips.ready).toBeDefined();
  });

  it("holds the sword in every frame he stands or swings in", () => {
    for (const name of ["idle", "ready", "attack"] as const) {
      const clip = hero.clips[name];
      expect(clip, `${name} clip`).toBeDefined();
      for (const frame of clip?.frames ?? []) {
        expect(hero.hand?.[frame], `${name} frame ${frame} needs a hand position`).toBeDefined();
      }
    }
  });

  it("splits the breathing frame at a whole row strictly inside the frame", () => {
    const breath = hero.clips.ready?.breath;
    expect(breath).toBeDefined();
    expect(Number.isInteger(breath?.splitRow)).toBe(true);
    expect(breath?.splitRow).toBeGreaterThan(0);
    expect(breath?.splitRow).toBeLessThan(hero.frameHeight);
  });

  it("keeps the home page's idle as the still arms-down frame", () => {
    expect(hero.clips.idle).toEqual({ frames: [0], framesPerSecond: 1 });
  });

  it("gives no other character a ready or breathing clip", () => {
    for (const id of characterIds.filter((character) => character !== "hero")) {
      const clips = Object.values(CHARACTERS[id].clips);
      expect(CHARACTERS[id].clips).not.toHaveProperty("ready");
      expect(clips.every((clip) => clip.breath === undefined)).toBe(true);
    }
  });
});

describe("framePosition", () => {
  it("counts frames left to right, then down", () => {
    const hero = CHARACTERS.hero;
    expect(framePosition(hero, 0)).toEqual({ x: 0, y: 0 });
    expect(framePosition(hero, 9)).toEqual({ x: 16, y: 16 });
    expect(framePosition(hero, 37)).toEqual({ x: 80, y: 64 });
  });

  it("finds a frame in a single-row sheet", () => {
    expect(framePosition(CHARACTERS.zombie, 10)).toEqual({ x: 320, y: 0 });
  });
});

describe("the cast", () => {
  it("gives every room an enemy with a sprite sheet", () => {
    for (const room of BATTLE_SETTINGS.rooms) {
      expect(characterIds).toContain(room.character);
      expect(room.character).not.toBe("hero");
    }
  });

  it("puts the Witch in the boss room, which is the last", () => {
    const boss = BATTLE_SETTINGS.rooms[BATTLE_SETTINGS.rooms.length - 1];
    expect(boss.character).toBe("witch");
  });
});
