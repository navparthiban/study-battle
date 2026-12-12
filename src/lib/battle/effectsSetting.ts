/** Where the browser remembers the "Battle effects" switch. */
export const EFFECTS_STORAGE_KEY = "study-battle-effects";

/** Effects are on unless the saved value is exactly "off", so nothing saved, or junk, means on. */
export function parseEffectsSetting(stored: string | null): boolean {
  return stored !== "off";
}

/** A cutscene plays only when the player wants effects and the device does not ask for less motion. */
export function shouldPlayCutscene({
  effectsOn,
  prefersReducedMotion,
}: {
  effectsOn: boolean;
  prefersReducedMotion: boolean;
}): boolean {
  return effectsOn && !prefersReducedMotion;
}
