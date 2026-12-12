import { useEffect, useRef, useState } from "react";
import { playbackAt, type Cutscene, type Playback } from "@/lib/battle/sequences";

const NOT_STARTED: Playback = {
  knight: null,
  enemy: null,
  effects: [],
  impacted: false,
  poisonLanded: false,
};

/**
 * Plays a cutscene timeline: returns what is on stage now and calls `onDone` when it ends.
 * Pass null when nothing is playing. Stopping early (a skip) is the caller's job: it clears
 * the scene, which also cancels the timers.
 */
export function useCutscene(scene: Cutscene | null, onDone: () => void): Playback {
  const [progress, setProgress] = useState<{ scene: Cutscene; playback: Playback } | null>(null);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    if (!scene) return;
    const moments = new Set([
      ...scene.steps.map((step) => step.atMs),
      scene.impactMs ?? 0,
      scene.poisonImpactMs ?? 0,
    ]);
    const timers = [...moments].map((atMs) =>
      setTimeout(() => setProgress({ scene, playback: playbackAt(scene, atMs) }), atMs),
    );
    timers.push(setTimeout(() => onDoneRef.current(), scene.totalMs));
    return () => timers.forEach(clearTimeout);
  }, [scene]);

  // A scene that has not fired its first timer yet shows nothing, never the last scene's ending.
  return scene && progress?.scene === scene ? progress.playback : NOT_STARTED;
}
