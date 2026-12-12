import { singleLevelOf, type DungeonMode } from "@/lib/questions/modes";
import { BATTLE_SETTINGS, type BattleSettings } from "./settings";

/**
 * The settings for a dungeon's mode. Normal is the settings as they are. A single-level mode is a
 * copy in which every room, and every special attack, asks that one level. Nothing else changes.
 */
export function settingsForMode(
  mode: DungeonMode,
  settings: BattleSettings = BATTLE_SETTINGS,
): BattleSettings {
  const level = singleLevelOf(mode);
  if (level === null) return settings;
  return {
    ...settings,
    rooms: settings.rooms.map((room) => ({
      ...room,
      difficulty: level,
      special: { ...room.special, questionDifficulty: level },
    })),
  };
}
