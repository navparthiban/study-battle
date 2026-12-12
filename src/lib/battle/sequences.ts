import type { Outcome, RunStatus } from "./engine";
import type { EnemyId } from "./sprites";

/**
 * The short scene that plays after each answer, as a timeline of timed steps. This file only
 * decides what happens and when; the stage turns each step into movement and effects.
 * A normal answer takes under a second so a battle never drags; a finishing blow is longer.
 */

export type CutsceneActor = "knight" | "enemy" | "effect";

export type CutsceneAction =
  // The knight
  | "dash-in"
  | "swing"
  | "whiff"
  | "return"
  | "sidestep"
  | "flash-shake"
  // The knight, when the poison ticks: a green flash
  | "poison-flash"
  // The knight, once the enemy is gone: sword raised in triumph
  | "victory"
  // The enemy (it also uses flash-shake, sidestep and return)
  | "engulf"
  | "dash"
  | "shoot"
  | "cast"
  // The Zombie's special: it leaps onto the knight's platform and crashes down. The knight hops over the ring.
  | "slam"
  | "hop-over"
  // The Skeleton's special: the knight leaps high and back so all three arrows fly under him
  | "hop-back"
  // The Slime's special: it swells, then leaps at the knight and blows up
  | "charge"
  // The Witch's special: she raises her staff, and arms come up out of the knight's platform. They
  // drag him down, or he leaps straight up and they close on nothing.
  | "summon"
  | "dragged"
  | "leap-up"
  // How each enemy ends: the Zombie and Skeleton collapse (the knight falls the same way when
  // he loses), the Slime bursts into bits, the boss shatters into sparks
  | "fall"
  | "burst"
  | "shatter"
  // Effects drawn on the stage
  | "slash"
  | "arrow"
  | "bolt"
  | "damage-number"
  | "poison-number"
  | "triple-arrow"
  | "dust-ring"
  | "explosion"
  | "goo-splat"
  | "summon-glow"
  | "grasping-arms"
  | "screen-flash"
  | "screen-shake"
  // The boss's platform: cracks spread across it, then purple light seeps through them
  | "platform-cracks"
  | "platform-glow";

export type CutsceneStep = { atMs: number; actor: CutsceneActor; action: CutsceneAction };

export type Cutscene = {
  /** Steps in the order they play. */
  steps: CutsceneStep[];
  totalMs: number;
  /** When the hit lands and the health bar should drain. Null when nobody is hit. */
  impactMs: number | null;
  /** When the poison tick lands, after the rest of the scene. Null when there is no tick. */
  poisonImpactMs: number | null;
};

/** What is happening on the stage at one moment of a scene. */
export type Playback = {
  /** The knight's and the enemy's latest action, or null before they have one. */
  knight: CutsceneAction | null;
  enemy: CutsceneAction | null;
  /** Every effect that has started, in order. */
  effects: CutsceneAction[];
  /** True once the hit has landed, which is when the health bars should drain. */
  impacted: boolean;
  /** True once the poison tick has landed, which is when the second drain and the poison line show. */
  poisonLanded: boolean;
};

/** What a scene shows once `elapsedMs` of it have played. */
export function playbackAt(scene: Cutscene, elapsedMs: number): Playback {
  const started = scene.steps.filter((step) => step.atMs <= elapsedMs);
  const latest = (actor: "knight" | "enemy") =>
    started.findLast((step) => step.actor === actor)?.action ?? null;
  return {
    knight: latest("knight"),
    enemy: latest("enemy"),
    effects: started.filter((step) => step.actor === "effect").map((step) => step.action),
    impacted: scene.impactMs !== null && elapsedMs >= scene.impactMs,
    poisonLanded: scene.poisonImpactMs !== null && elapsedMs >= scene.poisonImpactMs,
  };
}

/** The poison's tick on an enemy turn. `kills` is true when the tick is what knocks you out. */
export type PoisonTick = { kills: boolean };

/** Whether the answer ended the room (the enemy falls), ended the run (the knight falls), or neither. */
export type Finish = "none" | "enemy-falls" | "knight-falls";

/** Which finish the run's state calls for: a cleared room or a won dungeon, a lost run, or neither. */
export function finishAfter(status: RunStatus): Finish {
  switch (status) {
    case "room-cleared":
    case "won":
      return "enemy-falls";
    case "lost":
      return "knight-falls";
    case "playing":
      return "none";
  }
}

/**
 * Who the stage shows staying down right now. Nobody while an animated scene plays, because the
 * scene shows the fall itself. With nothing animated, the knight stays up while the poison tick
 * that knocks him out has not landed yet, so he never lies fallen beside a bar that still has health.
 */
export function finishToShow(
  status: RunStatus,
  showing: { animatedScenePlaying: boolean; poisonPending: boolean },
): Finish {
  if (showing.animatedScenePlaying) return "none";
  if (showing.poisonPending && status === "lost") return "none";
  return finishAfter(status);
}

/** The one way each enemy ends, for the stage to show it staying down once the scene is over. */
export function enemyEnding(enemy: EnemyId): "fall" | "burst" | "shatter" {
  return ENEMY_FINISHES[enemy].action;
}

/**
 * How an enemy attacks: up close it rushes you, from afar it sends something across the stage.
 * `recoverMs` is extra time before it goes home: the Slime stays on the knight for a moment,
 * longer when it covers him, so you can see him blink inside it.
 */
const NO_RECOVERY = { dodge: 0, hurt: 0 };
const ENEMY_ATTACKS: Record<
  EnemyId,
  {
    action: CutsceneAction;
    projectile?: "arrow" | "bolt";
    recoverMs: { dodge: number; hurt: number };
  }
> = {
  slime: { action: "engulf", recoverMs: { dodge: 250, hurt: 500 } },
  zombie: { action: "dash", recoverMs: NO_RECOVERY },
  skeleton: { action: "shoot", projectile: "arrow", recoverMs: NO_RECOVERY },
  witch: { action: "cast", projectile: "bolt", recoverMs: NO_RECOVERY },
};

/** How long the arrow or bolt takes to cross the stage. */
const PROJECTILE_FLIGHT_MS = 300;
const PROJECTILE_START_MS = 150;
/** When a close-up attacker reaches the knight. */
const RUSH_CONTACT_MS = 250;

/**
 * How each enemy ends. `pauseMs` is how long after the hit it waits before going: the boss holds
 * longer so the hit sinks in, then the screen shakes as it shatters. `durationMs` is how long the
 * ending takes before the knight steps back.
 */
const ENEMY_FINISHES: Record<
  EnemyId,
  {
    action: "fall" | "burst" | "shatter";
    pauseMs: number;
    durationMs: number;
    /** The boss's ending is a spectacle: the stage shakes and its platform cracks and glows. */
    isSpectacle: boolean;
  }
> = {
  slime: { action: "burst", pauseMs: 200, durationMs: 400, isSpectacle: false },
  zombie: { action: "fall", pauseMs: 200, durationMs: 400, isSpectacle: false },
  skeleton: { action: "fall", pauseMs: 200, durationMs: 400, isSpectacle: false },
  // The last and hardest enemy: the platform cracks during a long pause after the hit, then slow
  // purple flashes and sparks while light seeps through the cracks.
  witch: { action: "shatter", pauseMs: 1600, durationMs: 1600, isSpectacle: true },
};

/** The cracks start a moment after the hit and take 1.4 s to spread (fx-platform-cracks in globals.css). */
const CRACKS_START_AFTER_HIT_MS = 100;

/** After the enemy is gone the knight steps back, then holds his sword up. */
const KNIGHT_RETURN_MS = 200;
const VICTORY_HOLD_MS = 800;

/** Extra time the knight's defeat takes: the hit lands, then he falls and stays down. */
const KNIGHT_FALL_DELAY_MS = 200;
const KNIGHT_FALL_DURATION_MS = 1100;

function step(atMs: number, actor: CutsceneActor, action: CutsceneAction): CutsceneStep {
  return { atMs, actor, action };
}

/** Sorts by time. Steps at the same moment keep the order they were written in. */
function timeline(
  steps: CutsceneStep[],
  totalMs: number,
  impactMs: number | null,
  poisonImpactMs: number | null = null,
): Cutscene {
  const ordered = steps
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => a.entry.atMs - b.entry.atMs || a.index - b.index)
    .map(({ entry }) => entry);
  return { steps: ordered, totalMs, impactMs, poisonImpactMs };
}

/**
 * Ends a scene with the knight's defeat: a moment after the blow that knocks him out (`blowMs`) he
 * falls, and the scene lasts until he is down. The blow is the hit itself unless a poison tick
 * came after it, so `impactMs` is the blow's time when it is not given.
 */
function endingInKnightFall(
  steps: CutsceneStep[],
  blowMs: number,
  impactMs: number | null = blowMs,
  poisonImpactMs: number | null = null,
): Cutscene {
  const fallMs = blowMs + KNIGHT_FALL_DELAY_MS;
  return timeline(
    [...steps, step(fallMs, "knight", "fall")],
    fallMs + KNIGHT_FALL_DURATION_MS,
    impactMs,
    poisonImpactMs,
  );
}

/** How long a health bar takes to drain after a hit, and after a poison tick (a little slower). */
export const HIT_DRAIN_MS = 1000;
export const POISON_DRAIN_MS = 1400;

/** A rest after the hit's bar has finished draining, so the poison reads as a separate event. */
export const POISON_PAUSE_MS = 800;

/**
 * When the poison tick lands after a hit at `impactMs`: once the hit's bar has drained, plus the
 * rest. The one place this wait is worked out, with or without a cutscene.
 */
export function poisonTickAfterHitMs(impactMs: number): number {
  return impactMs + HIT_DRAIN_MS + POISON_PAUSE_MS;
}

/**
 * The scene for an answer when nothing is animated (Battle effects Off, or reduced motion). Nobody
 * moves; it only keeps time, so your bar shows the hit at once and the poison tick after the same
 * wait as in a cutscene.
 */
export function stillScene(hasPoisonTick: boolean): Cutscene {
  const tickMs = hasPoisonTick ? poisonTickAfterHitMs(0) : null;
  return timeline([], tickMs ?? 0, 0, tickMs);
}

/** The poison tick's own scene lasts this long: the knight flashes green and a number floats up. */
const POISON_TICK_MS = 500;

/**
 * Adds the poison tick after the rest of the scene, so the hit is seen first and the poison after
 * it. The tick waits until the hit's bar has finished draining, and then a rest, so the two never
 * run together.
 * A tick that knocks you out is followed by the knight's fall.
 */
function withPoisonTick(scene: Cutscene, tick: PoisonTick): Cutscene {
  const afterHitMs = scene.impactMs === null ? 0 : poisonTickAfterHitMs(scene.impactMs);
  const tickMs = Math.max(scene.totalMs, afterHitMs);
  const tickSteps = [step(tickMs, "knight", "poison-flash"), step(tickMs, "effect", "poison-number")];
  if (!tick.kills) {
    return timeline(
      [...scene.steps, ...tickSteps],
      tickMs + POISON_TICK_MS,
      scene.impactMs,
      tickMs,
    );
  }
  return endingInKnightFall([...scene.steps, ...tickSteps], tickMs, scene.impactMs, tickMs);
}

function yourTurn(outcome: "hit" | "miss", enemy: EnemyId, finish: Finish): Cutscene {
  if (outcome === "miss") {
    return timeline(
      [
        step(0, "knight", "dash-in"),
        step(250, "knight", "whiff"),
        step(250, "enemy", "sidestep"),
        step(500, "knight", "return"),
      ],
      700,
      null,
    );
  }

  const impactMs = 300;
  const steps = [
    step(0, "knight", "dash-in"),
    step(250, "knight", "swing"),
    step(impactMs, "effect", "slash"),
    step(impactMs, "enemy", "flash-shake"),
    step(impactMs, "effect", "damage-number"),
  ];
  if (finish !== "enemy-falls") {
    return timeline([...steps, step(500, "knight", "return")], 700, impactMs);
  }
  const ending = ENEMY_FINISHES[enemy];
  const endingMs = impactMs + ending.pauseMs;
  const returnMs = endingMs + ending.durationMs;
  const victoryMs = returnMs + KNIGHT_RETURN_MS;
  return timeline(
    [
      ...steps,
      step(impactMs, "effect", "screen-flash"),
      ...(ending.isSpectacle
        ? [
            step(impactMs + CRACKS_START_AFTER_HIT_MS, "effect", "platform-cracks"),
            step(endingMs, "effect", "screen-shake"),
            step(endingMs, "effect", "platform-glow"),
          ]
        : []),
      step(endingMs, "enemy", ending.action),
      step(returnMs, "knight", "return"),
      step(victoryMs, "knight", "victory"),
    ],
    victoryMs + VICTORY_HOLD_MS,
    impactMs,
  );
}

/**
 * The Zombie's ground slam, a special: it leaps onto the knight's platform and crashes down beside
 * him, the screen shakes and a dust ring sweeps across to him, then it leaps back home. A right
 * answer has him hop over the ring as it arrives; a wrong one lets it hit him.
 */
const SLAM_LAND_MS = 450;
const SLAM_RING_REACHES_KNIGHT_MS = 600;
const SLAM_HOME_MS = 1000;
const SLAM_END_MS = 1200;

function groundSlam(outcome: "dodge" | "hurt", finish: Finish): Cutscene {
  const steps = [
    step(0, "enemy", "slam"),
    step(SLAM_LAND_MS, "effect", "screen-shake"),
    step(SLAM_LAND_MS, "effect", "dust-ring"),
    step(SLAM_HOME_MS, "enemy", "return"),
  ];

  if (outcome === "dodge") {
    return timeline([...steps, step(SLAM_LAND_MS, "knight", "hop-over")], SLAM_END_MS, null);
  }

  const hurtSteps = [
    ...steps,
    step(SLAM_RING_REACHES_KNIGHT_MS, "knight", "flash-shake"),
    step(SLAM_RING_REACHES_KNIGHT_MS, "effect", "damage-number"),
  ];
  if (finish !== "knight-falls") {
    return timeline(hurtSteps, SLAM_END_MS, SLAM_RING_REACHES_KNIGHT_MS);
  }
  return endingInKnightFall(hurtSteps, SLAM_RING_REACHES_KNIGHT_MS);
}

/**
 * The Skeleton's triple arrow, a special: it rocks back and fires three poison-tipped arrows at
 * once. They spread out in height as they fly, one at the knight's head, one at his chest and one
 * at his feet, and take 0.4 s to cross the stage (a little slower than a normal arrow, so the fan
 * can be seen). A right answer has him leap up and back as they arrive, high enough that all three
 * fly under him; a wrong one lets all three hit, with one damage number.
 * Arrows that miss fly on to the stage's left edge, which is farther, so they take longer
 * (`fx-triple-arrow` in globals.css): that keeps their speed the same as a hit, and they reach his
 * spot at the same moment. The scene lasts until they have gone and his leap is over.
 */
const BARRAGE_FIRE_MS = 300;
const BARRAGE_FLIGHT_MS = 400;
const BARRAGE_ARRIVE_MS = BARRAGE_FIRE_MS + BARRAGE_FLIGHT_MS;
/** He is on his way a little before the first arrow reaches him, and takes 0.5 s (fx-knight-hop-back). */
const BARRAGE_HOP_MS = BARRAGE_ARRIVE_MS - 180;
const BARRAGE_HOP_DURATION_MS = 500;
/** The arrows that miss fly 66 percent of the stage instead of 40, at the same speed. */
const BARRAGE_PASS_FLIGHT_MS = 660;

function tripleArrow(outcome: "dodge" | "hurt", finish: Finish): Cutscene {
  const steps = [step(0, "enemy", "shoot"), step(BARRAGE_FIRE_MS, "effect", "triple-arrow")];

  if (outcome === "dodge") {
    return timeline(
      [
        ...steps,
        step(BARRAGE_HOP_MS, "knight", "hop-back"),
        step(BARRAGE_ARRIVE_MS + 100, "enemy", "return"),
      ],
      Math.max(BARRAGE_FIRE_MS + BARRAGE_PASS_FLIGHT_MS, BARRAGE_HOP_MS + BARRAGE_HOP_DURATION_MS) + 80,
      null,
    );
  }

  const hurtSteps = [
    ...steps,
    step(BARRAGE_ARRIVE_MS, "knight", "flash-shake"),
    step(BARRAGE_ARRIVE_MS, "effect", "damage-number"),
  ];
  if (finish !== "knight-falls") {
    return timeline(
      [...hurtSteps, step(BARRAGE_ARRIVE_MS + 200, "enemy", "return")],
      BARRAGE_ARRIVE_MS + 300,
      BARRAGE_ARRIVE_MS,
    );
  }
  return endingInKnightFall(
    [...hurtSteps, step(BARRAGE_ARRIVE_MS + 200, "enemy", "return")],
    BARRAGE_ARRIVE_MS,
  );
}

/**
 * The Slime's explosion, a special: it swells on its platform, leaps at the knight and blows up,
 * taking itself with it. The blast is the impact either way, so the Slime's bar drains then; a
 * right answer has the knight leap up and back so the blast goes off under him, a wrong one lets
 * it hit him. The Slime is gone afterwards (the stage hides it), so there is no "return", and the
 * knight raises his sword as after any cleared room, unless the blast knocks him out.
 * Goo from the blast splatters on the screen once the white flash has gone and drips off the
 * bottom (`GooSplat`); a scene that does not end in a fall lasts until the last drip has gone.
 */
const EXPLOSION_BLAST_MS = 750;
const EXPLOSION_GOO_AFTER_BLAST_MS = 150;
/** The drips are all gone by here (see `gooBlobs`), so this is also how long the scene lasts. */
const EXPLOSION_SCENE_MS = 1600;
/** He is airborne a little before the blast, like the Skeleton dodge's leap (fx-knight-hop-back). */
const EXPLOSION_HOP_MS = EXPLOSION_BLAST_MS - 180;
const EXPLOSION_HOP_DURATION_MS = 500;
const EXPLOSION_VICTORY_MS = EXPLOSION_HOP_MS + EXPLOSION_HOP_DURATION_MS + 30;

function slimeExplosion(outcome: "dodge" | "hurt", finish: Finish): Cutscene {
  const steps = [
    step(0, "enemy", "charge"),
    step(EXPLOSION_BLAST_MS, "effect", "explosion"),
    step(EXPLOSION_BLAST_MS, "effect", "screen-flash"),
    step(EXPLOSION_BLAST_MS, "effect", "screen-shake"),
    step(EXPLOSION_BLAST_MS + EXPLOSION_GOO_AFTER_BLAST_MS, "effect", "goo-splat"),
  ];

  if (outcome === "dodge") {
    return timeline(
      [
        ...steps,
        step(EXPLOSION_HOP_MS, "knight", "hop-back"),
        step(EXPLOSION_VICTORY_MS, "knight", "victory"),
      ],
      EXPLOSION_SCENE_MS,
      EXPLOSION_BLAST_MS,
    );
  }

  const hurtSteps = [
    ...steps,
    step(EXPLOSION_BLAST_MS, "knight", "flash-shake"),
    step(EXPLOSION_BLAST_MS, "effect", "damage-number"),
  ];
  if (finish !== "knight-falls") {
    return timeline(
      [...hurtSteps, step(EXPLOSION_VICTORY_MS, "knight", "victory")],
      EXPLOSION_SCENE_MS,
      EXPLOSION_BLAST_MS,
    );
  }
  return endingInKnightFall(hurtSteps, EXPLOSION_BLAST_MS);
}

/**
 * The Witch's summon, a special: she raises her staff and a purple glow spreads over the knight's
 * platform, then bony arms rise out of it around his feet and close. A wrong answer lets them grab
 * him and drag him down; a right one has him leap straight up, so the hands close on the empty spot
 * under him. The arms sink back as she lowers her staff. The arms are one effect: they rise, close
 * and sink on their own clock (`fx-grasping-arms` in globals.css), and what they close on is the
 * outcome.
 */
const SUMMON_ARMS_RISE_MS = 400;
const SUMMON_GRAB_MS = 650;
/**
 * He is off the ground a little before the hands close, and hangs over them until they have
 * sunk back, so he never lands on closed hands (fx-knight-leap-up; a test in arms.test.ts).
 */
const SUMMON_LEAP_MS = SUMMON_GRAB_MS - 180;
const SUMMON_LEAP_DURATION_MS = 800;
const SUMMON_ARMS_SINK_MS = 1100;
const SUMMON_END_MS = 1400;

function summonTheDead(outcome: "dodge" | "hurt", finish: Finish): Cutscene {
  const steps = [
    step(0, "enemy", "summon"),
    step(0, "effect", "summon-glow"),
    step(SUMMON_ARMS_RISE_MS, "effect", "grasping-arms"),
    step(SUMMON_ARMS_SINK_MS, "enemy", "return"),
  ];

  if (outcome === "dodge") {
    return timeline(
      [...steps, step(SUMMON_LEAP_MS, "knight", "leap-up")],
      Math.max(SUMMON_END_MS, SUMMON_LEAP_MS + SUMMON_LEAP_DURATION_MS),
      null,
    );
  }

  const hurtSteps = [
    ...steps,
    step(SUMMON_GRAB_MS, "knight", "dragged"),
    step(SUMMON_GRAB_MS, "effect", "damage-number"),
  ];
  if (finish !== "knight-falls") return timeline(hurtSteps, SUMMON_END_MS, SUMMON_GRAB_MS);
  return endingInKnightFall(hurtSteps, SUMMON_GRAB_MS);
}

function enemyTurn(outcome: "dodge" | "hurt", enemy: EnemyId, finish: Finish, special: boolean): Cutscene {
  if (special && enemy === "slime") return slimeExplosion(outcome, finish);
  if (special && enemy === "zombie") return groundSlam(outcome, finish);
  if (special && enemy === "skeleton") return tripleArrow(outcome, finish);
  if (special && enemy === "witch") return summonTheDead(outcome, finish);

  const attack = ENEMY_ATTACKS[enemy];
  const steps = [step(0, "enemy", attack.action)];

  // When the attack reaches the knight, and when he must start moving to get out of its way.
  let contactMs = RUSH_CONTACT_MS;
  if (attack.projectile) {
    steps.push(step(PROJECTILE_START_MS, "effect", attack.projectile));
    contactMs = PROJECTILE_START_MS + PROJECTILE_FLIGHT_MS;
  }

  if (outcome === "dodge") {
    const sidestepMs = contactMs - 150;
    return timeline(
      [
        ...steps,
        step(sidestepMs, "knight", "sidestep"),
        step(contactMs + 100 + attack.recoverMs.dodge, "enemy", "return"),
      ],
      contactMs + 250 + attack.recoverMs.dodge,
      null,
    );
  }

  const hurtSteps = [
    ...steps,
    step(contactMs, "knight", "flash-shake"),
    step(contactMs, "effect", "damage-number"),
  ];
  if (finish !== "knight-falls") {
    return timeline(
      [...hurtSteps, step(contactMs + 200 + attack.recoverMs.hurt, "enemy", "return")],
      contactMs + 250 + attack.recoverMs.hurt,
      contactMs,
    );
  }
  return endingInKnightFall(hurtSteps, contactMs);
}

/**
 * The scene for one answer. A finish that does not fit the outcome (the enemy falling after a
 * miss, say) is ignored, so callers can pass the room's state without checking it first. On the
 * enemy's turn, `special` says it was a special attack, and every enemy has its own scene for
 * one. The Slime's explosion ends the room even when dodged, so it keeps the finish on a dodge too.
 */
export function cutsceneFor(
  outcome: Outcome,
  enemy: EnemyId,
  finish: Finish,
  special = false,
  poisonTick?: PoisonTick,
): Cutscene {
  switch (outcome) {
    case "hit":
    case "miss":
      return yourTurn(outcome, enemy, outcome === "hit" ? finish : "none");
    case "dodge":
    case "hurt": {
      const keepsFinish = outcome === "hurt" || (special && enemy === "slime");
      // When the tick is what knocks you out, the knight falls after it, not after the hit.
      const sceneFinish = keepsFinish && !poisonTick?.kills ? finish : "none";
      const scene = enemyTurn(outcome, enemy, sceneFinish, special);
      return poisonTick ? withPoisonTick(scene, poisonTick) : scene;
    }
  }
}
