import { z } from "zod";
import type { Difficulty } from "./questions";

/** How a dungeon's questions are spread: easy to hard room by room, or all one level. */
export const DUNGEON_MODES = ["normal", "easy", "medium", "hard"] as const;
export type DungeonMode = (typeof DUNGEON_MODES)[number];

export const MODE_LABELS: Record<DungeonMode, string> = {
  normal: "Normal",
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

export const MODE_DESCRIPTIONS: Record<DungeonMode, string> = {
  normal: "Easy to hard, room by room",
  easy: "Only easy questions",
  medium: "Only medium questions",
  hard: "Only hard questions",
};

/** The one level every question has in this mode, or null for normal. */
export function singleLevelOf(mode: DungeonMode): Difficulty | null {
  return mode === "normal" ? null : mode;
}

/**
 * The batches a dungeon is written in: the first one when it is created, then the later ones
 * in the background, in order. In normal mode hard comes three times: rooms 3 and the boss use
 * about 10 of them at a typical accuracy, and the third batch leaves the boss fresh hard questions
 * to go with the ones you missed. The extra batch is last in the queue, so it never delays the game
 * starting. A single-level mode writes that level every time.
 */
export function batchPlanFor(mode: DungeonMode): { first: Difficulty; later: Difficulty[] } {
  const level = singleLevelOf(mode);
  if (level === null) return { first: "easy", later: ["medium", "hard", "hard", "hard"] };
  return { first: level, later: [level, level, level, level] };
}

/** The status line's count of ready questions: every level in normal mode, only the mode's own level otherwise. */
export function describeCounts(counts: Record<Difficulty, number>, mode: DungeonMode): string {
  const level = singleLevelOf(mode);
  if (level !== null) return `${counts[level]} ${level}`;
  return `${counts.easy} easy · ${counts.medium} medium · ${counts.hard} hard`;
}

/** The mode if `raw` is exactly one of the four, otherwise null. */
export function parseMode(raw: unknown): DungeonMode | null {
  const parsed = z.enum(DUNGEON_MODES).safeParse(raw);
  return parsed.success ? parsed.data : null;
}
