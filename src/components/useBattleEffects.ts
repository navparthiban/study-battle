import { useCallback, useSyncExternalStore } from "react";
import { EFFECTS_STORAGE_KEY, parseEffectsSetting } from "@/lib/battle/effectsSetting";

const listeners = new Set<() => void>();

function readStored() {
  try {
    return localStorage.getItem(EFFECTS_STORAGE_KEY);
  } catch {
    // Storage can be blocked (private windows). Effects then stay on, and the choice is not remembered.
    return null;
  }
}

// If storage is blocked, the choice cannot be saved, so it is kept here for as long as the page is open.
let unsavedChoice: boolean | null = null;

function readEffectsOn() {
  const stored = readStored();
  if (stored === null && unsavedChoice !== null) return unsavedChoice;
  return parseEffectsSetting(stored);
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Whether the player wants battle effects (the cutscenes), remembered in this browser. The server
 * render assumes on, so the first paint matches; the saved choice appears right after.
 */
export function useBattleEffects() {
  const effectsOn = useSyncExternalStore(subscribe, readEffectsOn, () => true);

  const setEffectsOn = useCallback((next: boolean) => {
    unsavedChoice = next;
    try {
      localStorage.setItem(EFFECTS_STORAGE_KEY, next ? "on" : "off");
    } catch {
      // Blocked storage: the choice lasts until the page closes.
    }
    listeners.forEach((listener) => listener());
  }, []);

  return { effectsOn, setEffectsOn };
}
