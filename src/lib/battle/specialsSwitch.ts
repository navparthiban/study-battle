import { BATTLE_SETTINGS, type BattleSettings } from "./settings";

/**
 * Whether the page address asks for `?special=always`. This is a way for the developer to see a
 * special attack without waiting for the dice, so it does nothing in a production build. Only the
 * exact word counts; anything else is ignored.
 */
export function isAlwaysSpecialsRequested(
  value: string | string[] | undefined,
  { isProduction }: { isProduction: boolean },
) {
  return !isProduction && value === "always";
}

/**
 * The settings with special attacks on and every chance-based special certain and never capped.
 * The engine's own rules still hold, so a chance-based special still never opens a room's fight
 * and no special comes twice in a row: "always" means every enemy turn those rules allow. The Slime keeps its
 * low-health trigger, but starts its fight just above it (the trigger plus your smallest hit), so
 * one hit always leaves it alive and ready to explode instead of sometimes killing it first.
 * Every other number is unchanged.
 */
export function alwaysSpecialSettings(base: BattleSettings = BATTLE_SETTINGS): BattleSettings {
  return {
    ...base,
    specialsEnabled: true,
    rooms: base.rooms.map((room) => {
      const { trigger } = room.special;
      if (trigger.kind === "chance") {
        return {
          ...room,
          special: { ...room.special, trigger: { kind: "chance", chance: 1, maxPerRoom: Infinity } },
        };
      }
      return { ...room, enemyHp: trigger.atOrBelow + base.playerDamage.min };
    }),
  };
}
