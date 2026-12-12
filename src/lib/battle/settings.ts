import type { Difficulty } from "@/lib/questions/questions";
import type { EnemyId } from "./sprites";

/** An inclusive range of whole numbers, rolled each time. */
export type Range = { min: number; max: number };

/** When an enemy uses its special attack on one of its turns. */
export type SpecialTrigger =
  /** By chance on any enemy turn, up to `maxPerRoom` times. */
  | { kind: "chance"; chance: number; maxPerRoom: number }
  /** On its next turn once its health is at or below this, whatever the dice say. */
  | { kind: "low-health"; atOrBelow: number };

/** An enemy's special attack: a harder hit that a right answer still dodges. */
export type SpecialSettings = {
  name: string;
  trigger: SpecialTrigger;
  /** What the special takes off you when you fail to dodge it. */
  damage: Range;
  /** The special's question comes from this level, not the room's. */
  questionDifficulty: Difficulty;
  /** If set, a special that hurts you also poisons you: a little damage after each enemy turn. */
  poison?: PoisonSettings;
};

/** Poison from a special: how many enemy turns it lasts and what each one takes off you. */
export type PoisonSettings = {
  turns: number;
  damage: Range;
};

export type RoomSettings = {
  enemyName: string;
  /** Which sprite sheet draws the enemy (see `sprites.ts`). */
  character: EnemyId;
  enemyHp: number;
  /** Which questions the room draws from. */
  difficulty: Difficulty;
  special: SpecialSettings;
};

export type BattleSettings = {
  playerMaxHp: number;
  /** What one of your hits takes off the enemy. */
  playerDamage: Range;
  /** What one enemy hit takes off you when you fail to dodge. */
  enemyDamage: Range;
  /** Whether enemies use their special attacks at all. */
  specialsEnabled: boolean;
  /** Health you get back when you clear a room, up to your maximum. */
  healBetweenRooms: number;
  /** The rooms in order. The last one is the boss. */
  rooms: RoomSettings[];
};

/**
 * Every number that decides how hard a run is lives here, so tuning is one edit.
 * Aim, from full health: two wrong dodges in a row never end a run in any room, and three never
 * do in the Slime's and Zombie's rooms. Where the Skeleton's poison is at work (its room and the
 * Witch's), three in a row can. `balance.test.ts` checks this.
 */
export const BATTLE_SETTINGS: BattleSettings = {
  playerMaxHp: 100,
  playerDamage: { min: 25, max: 35 },
  enemyDamage: { min: 12, max: 18 },
  specialsEnabled: true,
  healBetweenRooms: 25,
  rooms: [
    {
      enemyName: "Slime",
      character: "slime",
      enemyHp: 60,
      difficulty: "easy",
      special: {
        name: "explosion",
        trigger: { kind: "low-health", atOrBelow: 20 },
        damage: { min: 25, max: 35 },
        questionDifficulty: "medium",
      },
    },
    {
      enemyName: "Zombie",
      character: "zombie",
      enemyHp: 80,
      difficulty: "medium",
      special: {
        name: "ground slam",
        trigger: { kind: "chance", chance: 0.5, maxPerRoom: 4 },
        damage: { min: 30, max: 40 },
        questionDifficulty: "hard",
      },
    },
    {
      enemyName: "Skeleton",
      character: "skeleton",
      enemyHp: 100,
      difficulty: "hard",
      special: {
        name: "triple arrow",
        trigger: { kind: "chance", chance: 0.65, maxPerRoom: 5 },
        damage: { min: 30, max: 40 },
        questionDifficulty: "hard",
        poison: { turns: 3, damage: { min: 5, max: 8 } },
      },
    },
    {
      enemyName: "Dungeon Witch",
      character: "witch",
      enemyHp: 120,
      difficulty: "hard",
      special: {
        name: "summon the dead",
        trigger: { kind: "chance", chance: 0.75, maxPerRoom: 6 },
        damage: { min: 30, max: 40 },
        questionDifficulty: "hard",
      },
    },
  ],
};
