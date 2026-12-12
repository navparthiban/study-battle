import { describe, expect, it } from "vitest";
import {
  answerStage,
  buildAnswerSnapshot,
  playerBarView,
  type AnswerSnapshot,
} from "./playerBar";
import {
  HIT_DRAIN_MS,
  playbackAt,
  POISON_DRAIN_MS,
  poisonTickAfterHitMs,
  stillScene,
  type Cutscene,
} from "./sequences";

/** You at 100 HP, an arrow takes 35 and poisons you (3 turns left), no tick that turn. */
const poisonedByArrow: AnswerSnapshot = {
  hpBefore: 100,
  poisonTurnsBefore: 0,
  hpAfterHit: 65,
  hasTick: false,
};

/** You at 65 HP and poisoned (3 left); a hit takes 15, then the poison takes 6 (2 left). */
const hitThenTick: AnswerSnapshot = {
  hpBefore: 65,
  poisonTurnsBefore: 3,
  hpAfterHit: 50,
  hasTick: true,
};

describe("buildAnswerSnapshot", () => {
  it("with no poison, stops at the health the hit left and has no tick", () => {
    const snapshot = buildAnswerSnapshot({ hp: 100, poisonTurnsLeft: 0 }, {
      outcome: "hurt",
      damage: 15,
      poisonDamage: 0,
    });
    expect(snapshot).toEqual({ hpBefore: 100, poisonTurnsBefore: 0, hpAfterHit: 85, hasTick: false });
  });

  it("shows the health the hit left before a tick you survive", () => {
    const snapshot = buildAnswerSnapshot({ hp: 65, poisonTurnsLeft: 3 }, {
      outcome: "hurt",
      damage: 15,
      poisonDamage: 6,
    });
    expect(snapshot).toEqual({ hpBefore: 65, poisonTurnsBefore: 3, hpAfterHit: 50, hasTick: true });
  });

  it("leaves your health alone when your own hit lands, because that damage is the enemy's", () => {
    const snapshot = buildAnswerSnapshot({ hp: 70, poisonTurnsLeft: 0 }, {
      outcome: "hit",
      damage: 30,
      poisonDamage: 0,
    });
    expect(snapshot.hpAfterHit).toBe(70);
  });

  it("keeps your health where it was when you dodge and the tick knocks you out", () => {
    // 3 HP, the poison rolls 6: the engine stops health at 0, so the tick took only 3 of its 6.
    const snapshot = buildAnswerSnapshot({ hp: 3, poisonTurnsLeft: 2 }, {
      outcome: "dodge",
      damage: 0,
      poisonDamage: 6,
    });
    expect(snapshot.hpAfterHit).toBe(3);
  });

  it("shows the health the hit left when the tick after it knocks you out", () => {
    // 20 HP, hit for 15, the poison rolls 8: the bar must stop at 5, not 8.
    const snapshot = buildAnswerSnapshot({ hp: 20, poisonTurnsLeft: 2 }, {
      outcome: "hurt",
      damage: 15,
      poisonDamage: 8,
    });
    expect(snapshot.hpAfterHit).toBe(5);
  });
});

describe("playerBarView", () => {
  it("with no answer being shown, shows the run's health and poison", () => {
    expect(playerBarView({ hp: 80, poisonTurnsLeft: 2 }, null, "settled")).toEqual({
      hp: 80,
      poisonTurnsLeft: 2,
      drainMs: HIT_DRAIN_MS,
    });
  });

  it("keeps the old health and poison until the hit lands", () => {
    const view = playerBarView({ hp: 65, poisonTurnsLeft: 3 }, poisonedByArrow, "before-impact");
    expect(view).toEqual({ hp: 100, poisonTurnsLeft: 0, drainMs: HIT_DRAIN_MS });
  });

  it("turns the poison on at the moment the arrow lands", () => {
    const view = playerBarView({ hp: 65, poisonTurnsLeft: 3 }, poisonedByArrow, "after-impact");
    expect(view).toEqual({ hp: 65, poisonTurnsLeft: 3, drainMs: HIT_DRAIN_MS });
  });

  it("stops at the health the hit left, with the old poison count, until the tick lands", () => {
    const view = playerBarView({ hp: 44, poisonTurnsLeft: 2 }, hitThenTick, "after-impact");
    expect(view).toEqual({ hp: 50, poisonTurnsLeft: 3, drainMs: HIT_DRAIN_MS });
  });

  it("drains the tick slower, and counts down when it lands", () => {
    const view = playerBarView({ hp: 44, poisonTurnsLeft: 2 }, hitThenTick, "settled");
    expect(view).toEqual({ hp: 44, poisonTurnsLeft: 2, drainMs: POISON_DRAIN_MS });
  });

  it("turns the poison off when the last tick lands", () => {
    const lastTick: AnswerSnapshot = { ...hitThenTick, poisonTurnsBefore: 1 };
    const beforeTick = playerBarView({ hp: 44, poisonTurnsLeft: 0 }, lastTick, "after-impact");
    expect(beforeTick.poisonTurnsLeft).toBe(1);
    const afterTick = playerBarView({ hp: 44, poisonTurnsLeft: 0 }, lastTick, "settled");
    expect(afterTick.poisonTurnsLeft).toBe(0);
  });

  it("drains an answer with no tick at the hit speed once it settles", () => {
    const view = playerBarView({ hp: 65, poisonTurnsLeft: 3 }, poisonedByArrow, "settled");
    expect(view.drainMs).toBe(HIT_DRAIN_MS);
  });
});

describe("answerStage", () => {
  const beforeTheHit = { hasImpact: true, impacted: false, poisonLanded: false };

  it("is settled once the answer's scene is over", () => {
    expect(answerStage(null)).toBe("settled");
  });

  it("is before the hit until a scene's hit lands", () => {
    expect(answerStage(beforeTheHit)).toBe("before-impact");
  });

  it("is after the hit once it lands and the poison tick has not", () => {
    expect(answerStage({ ...beforeTheHit, impacted: true })).toBe("after-impact");
  });

  it("is after the hit from the start of a scene with no hit in it, such as a dodge", () => {
    expect(answerStage({ ...beforeTheHit, hasImpact: false })).toBe("after-impact");
  });

  it("is settled once the poison tick lands", () => {
    expect(answerStage({ hasImpact: true, impacted: true, poisonLanded: true })).toBe("settled");
  });

  it("is settled once the poison tick lands in a scene with no hit in it", () => {
    expect(answerStage({ hasImpact: false, impacted: false, poisonLanded: true })).toBe("settled");
  });
});

describe("the bar's stage on a still scene's clock (Battle effects Off)", () => {
  /** The stage a scene's clock gives your bar at one moment. */
  function stageAt(scene: Cutscene, elapsedMs: number) {
    const { impacted, poisonLanded } = playbackAt(scene, elapsedMs);
    return answerStage({ hasImpact: scene.impactMs !== null, impacted, poisonLanded });
  }

  it("shows the hit from the start, and the poison only when its wait is over", () => {
    const scene = stillScene(true);
    const tickMs = poisonTickAfterHitMs(0);
    expect(stageAt(scene, 0)).toBe("after-impact");
    expect(stageAt(scene, tickMs - 1)).toBe("after-impact");
    expect(stageAt(scene, tickMs)).toBe("settled");
  });

  it("with no poison tick, shows the hit from the start and never waits for one", () => {
    const scene = stillScene(false);
    expect(stageAt(scene, 0)).toBe("after-impact");
    expect(stageAt(scene, scene.totalMs)).toBe("after-impact");
  });
});
