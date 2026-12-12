import type { AnswerResult } from "./engine";
import { HIT_DRAIN_MS, POISON_DRAIN_MS } from "./sequences";

/** What was true about you just before an answer, and right after its hit but before the poison. */
export type AnswerSnapshot = {
  hpBefore: number;
  /** Enemy turns of poison you had left before the answer. Zero when you were not poisoned. */
  poisonTurnsBefore: number;
  /** Your health after the hit, before the poison tick took its share. */
  hpAfterHit: number;
  /** True when the poison ticked after this answer. */
  hasTick: boolean;
};

/**
 * The snapshot for one answer: you `before` it, and what the answer did. `result` is null when
 * there is nothing to show.
 */
export function buildAnswerSnapshot(
  before: { hp: number; poisonTurnsLeft: number },
  result: Pick<AnswerResult, "outcome" | "damage" | "poisonDamage"> | null,
): AnswerSnapshot {
  // Worked forwards from the hit. Adding the poison back onto your final health is wrong when the
  // tick knocks you out, because health stops at 0 and the tick took less than it rolled.
  const hitDamage = result?.outcome === "hurt" ? result.damage : 0;
  return {
    hpBefore: before.hp,
    poisonTurnsBefore: before.poisonTurnsLeft,
    hpAfterHit: Math.max(0, before.hp - hitDamage),
    hasTick: (result?.poisonDamage ?? 0) > 0,
  };
}

/** How far an answer has got: before its hit lands, after it lands, or all of it done. */
export type AnswerStage = "before-impact" | "after-impact" | "settled";

/** Where a playing scene has got to. */
export type ScenePlayback = {
  /** False for a scene with no hit in it, such as a dodge. */
  hasImpact: boolean;
  impacted: boolean;
  poisonLanded: boolean;
};

/**
 * Which moment of an answer your bar should show. `scene` is the scene keeping time for the answer,
 * animated or still; null once it is over.
 */
export function answerStage(scene: ScenePlayback | null): AnswerStage {
  if (!scene) return "settled";
  if (scene.poisonLanded) return "settled";
  if (scene.impacted || !scene.hasImpact) return "after-impact";
  return "before-impact";
}

/** What your health bar and poison tag show, and how long the bar takes to get there. */
export type PlayerBarView = {
  hp: number;
  /** Enemy turns of poison left. Zero when the bar is not poisoned. */
  poisonTurnsLeft: number;
  drainMs: number;
};

/**
 * What your bar shows while an answer plays out. Health and poison change at the moment they
 * happen: the hit first, then the poison tick, which drains slower. `current` is the run's state
 * after the answer; `snapshot` is null when no answer is being shown.
 */
export function playerBarView(
  current: { hp: number; poisonTurnsLeft: number },
  snapshot: AnswerSnapshot | null,
  stage: AnswerStage,
): PlayerBarView {
  if (!snapshot) return { ...current, drainMs: HIT_DRAIN_MS };

  if (stage === "before-impact") {
    return { hp: snapshot.hpBefore, poisonTurnsLeft: snapshot.poisonTurnsBefore, drainMs: HIT_DRAIN_MS };
  }
  if (stage === "after-impact") {
    // With a tick still to come, the poison keeps its old count until the tick lands.
    return snapshot.hasTick
      ? { hp: snapshot.hpAfterHit, poisonTurnsLeft: snapshot.poisonTurnsBefore, drainMs: HIT_DRAIN_MS }
      : { ...current, drainMs: HIT_DRAIN_MS };
  }
  return { ...current, drainMs: snapshot.hasTick ? POISON_DRAIN_MS : HIT_DRAIN_MS };
}
