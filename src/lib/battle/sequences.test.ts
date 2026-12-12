import { describe, expect, it } from "vitest";
import type { Outcome } from "./engine";
import {
  cutsceneFor,
  finishAfter,
  finishToShow,
  HIT_DRAIN_MS,
  playbackAt,
  POISON_PAUSE_MS,
  poisonTickAfterHitMs,
  stillScene,
  type Cutscene,
  type CutsceneActor,
} from "./sequences";
import type { EnemyId } from "./sprites";

const ENEMIES: EnemyId[] =["slime", "zombie", "skeleton", "witch"];
const OUTCOMES: Outcome[] = ["hit", "miss", "dodge", "hurt"];

function actionsOf(cutscene: Cutscene, actor: CutsceneActor) {
  return cutscene.steps.filter((step) => step.actor === actor).map((step) => step.action);
}

describe("cutsceneFor timing", () => {
  it.each(ENEMIES.flatMap((enemy) => OUTCOMES.map((outcome) => [enemy, outcome] as const)))(
    "keeps a normal %s %s short",
    (enemy, outcome) => {
      const cutscene = cutsceneFor(outcome, enemy, "none");
      // The one exception: the Slime stays on the knight long enough to see him blink inside it.
      const limitMs = enemy === "slime" && outcome === "hurt" ? 1000 : 800;
      expect(cutscene.totalMs).toBeGreaterThan(0);
      expect(cutscene.totalMs).toBeLessThanOrEqual(limitMs);
    },
  );

  it("never schedules a step after the cutscene ends", () => {
    for (const enemy of ENEMIES) {
      for (const outcome of OUTCOMES) {
        for (const finish of ["none", "enemy-falls", "knight-falls"] as const) {
          const cutscene = cutsceneFor(outcome, enemy, finish);
          for (const step of cutscene.steps) {
            expect(step.atMs).toBeGreaterThanOrEqual(0);
            expect(step.atMs).toBeLessThanOrEqual(cutscene.totalMs);
          }
        }
      }
    }
  });

  it("lists steps in the order they play", () => {
    const cutscene = cutsceneFor("hurt", "skeleton", "none");
    const times = cutscene.steps.map((step) => step.atMs);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it.each(ENEMIES)("keeps the finishing blow on the %s short enough, and longer than a normal hit", (enemy) => {
    const normal = cutsceneFor("hit", enemy, "none");
    const finishing = cutsceneFor("hit", enemy, "enemy-falls");
    // The boss, the Witch, is the last and hardest enemy, so her finish is allowed to be much longer.
    const limitMs = enemy === "witch" ? 5000 : 2000;
    expect(finishing.totalMs).toBeGreaterThan(normal.totalMs);
    expect(finishing.totalMs).toBeLessThanOrEqual(limitMs);
  });

  it.each(ENEMIES)("keeps the knight's defeat by the %s under 2.5 seconds", (enemy) => {
    const normal = cutsceneFor("hurt", enemy, "none");
    const defeat = cutsceneFor("hurt", enemy, "knight-falls");
    expect(defeat.totalMs).toBeGreaterThan(normal.totalMs);
    expect(defeat.totalMs).toBeLessThanOrEqual(2500);
  });
});

describe("cutsceneFor your turn", () => {
  it("a hit: the knight dashes and swings, the enemy flashes, a slash and a damage number show", () => {
    const cutscene = cutsceneFor("hit", "slime", "none");
    expect(actionsOf(cutscene, "knight")).toEqual(["dash-in", "swing", "return"]);
    expect(actionsOf(cutscene, "enemy")).toContain("flash-shake");
    expect(actionsOf(cutscene, "effect")).toEqual(expect.arrayContaining(["slash", "damage-number"]));
  });

  it("the health bar drains when the hit lands, not before", () => {
    const cutscene = cutsceneFor("hit", "zombie", "none");
    const swing = cutscene.steps.find((step) => step.action === "swing")!;
    expect(cutscene.impactMs).not.toBeNull();
    expect(cutscene.impactMs!).toBeGreaterThan(swing.atMs - 1);
    expect(cutscene.impactMs!).toBeLessThan(cutscene.totalMs);
  });

  it("a miss: the swing whiffs and the enemy sidesteps, with no slash and no damage number", () => {
    const cutscene = cutsceneFor("miss", "skeleton", "none");
    expect(actionsOf(cutscene, "knight")).toEqual(["dash-in", "whiff", "return"]);
    expect(actionsOf(cutscene, "enemy")).toEqual(["sidestep"]);
    expect(actionsOf(cutscene, "effect")).toEqual([]);
    expect(cutscene.impactMs).toBeNull();
  });
});

describe("cutsceneFor the enemy's turn", () => {
  it("each enemy attacks in its own way", () => {
    expect(actionsOf(cutsceneFor("dodge", "slime", "none"), "enemy")).toContain("engulf");
    expect(actionsOf(cutsceneFor("dodge", "zombie", "none"), "enemy")).toContain("dash");
    expect(actionsOf(cutsceneFor("dodge", "skeleton", "none"), "effect")).toContain("arrow");
    expect(actionsOf(cutsceneFor("dodge", "witch", "none"), "effect")).toContain("bolt");
  });

  it("a dodge: the knight sidesteps and nothing hurts him", () => {
    for (const enemy of ENEMIES) {
      const cutscene = cutsceneFor("dodge", enemy, "none");
      expect(actionsOf(cutscene, "knight")).toEqual(["sidestep"]);
      expect(actionsOf(cutscene, "effect")).not.toContain("damage-number");
      expect(cutscene.impactMs).toBeNull();
    }
  });

  it("when hurt: the knight flashes and shakes, a damage number shows and the bar drains at impact", () => {
    for (const enemy of ENEMIES) {
      const cutscene = cutsceneFor("hurt", enemy, "none");
      expect(actionsOf(cutscene, "knight")).toEqual(["flash-shake"]);
      expect(actionsOf(cutscene, "effect")).toContain("damage-number");
      expect(cutscene.impactMs).not.toBeNull();
      expect(cutscene.impactMs!).toBeLessThan(cutscene.totalMs);
    }
  });

  it("the Slime stays on the knight while he blinks, then goes home", () => {
    const cutscene = cutsceneFor("hurt", "slime", "none");
    const goesHome = cutscene.steps.find((step) => step.actor === "enemy" && step.action === "return")!;
    // The knight's blink lasts 300 ms; the Slime must still be on him for all of it.
    expect(goesHome.atMs - cutscene.impactMs!).toBeGreaterThanOrEqual(600);
  });

  it("a dodged Slime lands on the empty spot after the knight has moved", () => {
    const cutscene = cutsceneFor("dodge", "slime", "none");
    const hop = cutscene.steps.find((step) => step.action === "sidestep")!;
    const goesHome = cutscene.steps.find((step) => step.action === "return")!;
    expect(hop.atMs).toBeLessThan(goesHome.atMs);
    expect(goesHome.atMs).toBeGreaterThanOrEqual(500);
  });

  it("a ranged attack hits only after the arrow or bolt has crossed the stage", () => {
    const melee = cutsceneFor("hurt", "zombie", "none");
    const ranged = cutsceneFor("hurt", "skeleton", "none");
    expect(ranged.impactMs!).toBeGreaterThan(melee.impactMs!);
  });
});

describe("cutsceneFor finishing blows", () => {
  it.each(["zombie", "skeleton"] as const)("the %s collapses after the hit, with a screen flash", (enemy) => {
    const cutscene = cutsceneFor("hit", enemy, "enemy-falls");
    expect(actionsOf(cutscene, "enemy")).toContain("fall");
    expect(actionsOf(cutscene, "effect")).toContain("screen-flash");
    const fall = cutscene.steps.find((step) => step.action === "fall")!;
    expect(fall.atMs).toBeGreaterThan(cutscene.impactMs!);
  });

  it("the Slime bursts instead of collapsing, because its sheet has no fall frames", () => {
    const cutscene = cutsceneFor("hit", "slime", "enemy-falls");
    expect(actionsOf(cutscene, "enemy")).toContain("burst");
    expect(actionsOf(cutscene, "enemy")).not.toContain("fall");
    const burst = cutscene.steps.find((step) => step.action === "burst")!;
    expect(burst.atMs).toBeGreaterThan(cutscene.impactMs!);
  });

  it("the Witch shatters with the screen shaking, after a pause that lets the hit sink in", () => {
    const cutscene = cutsceneFor("hit", "witch", "enemy-falls");
    expect(actionsOf(cutscene, "enemy")).toContain("shatter");
    expect(actionsOf(cutscene, "enemy")).not.toContain("fall");
    expect(actionsOf(cutscene, "effect")).toEqual(
      expect.arrayContaining(["screen-flash", "screen-shake"]),
    );
    const shatter = cutscene.steps.find((step) => step.action === "shatter")!;
    // A normal room enemy collapses 200 ms after the hit; the boss waits longer.
    const zombieFall = cutsceneFor("hit", "zombie", "enemy-falls").steps.find(
      (step) => step.action === "fall",
    )!;
    expect(shatter.atMs).toBeGreaterThan(zombieFall.atMs);
  });

  it("gives the boss's three purple flashes and her sparks time to finish before the knight steps back", () => {
    const cutscene = cutsceneFor("hit", "witch", "enemy-falls");
    const shatter = cutscene.steps.find((step) => step.action === "shatter")!;
    const stepsBack = cutscene.steps.find(
      (step) => step.actor === "knight" && step.action === "return",
    )!;
    // 1000 ms of flashes, then the sparks start; they need about 500 ms more to read.
    expect(stepsBack.atMs - shatter.atMs).toBeGreaterThanOrEqual(1500);
  });

  it("makes the boss's finish clearly longer than a room enemy's, with a long pause after the hit", () => {
    const boss = cutsceneFor("hit", "witch", "enemy-falls");
    const zombie = cutsceneFor("hit", "zombie", "enemy-falls");
    expect(boss.totalMs).toBeGreaterThanOrEqual(zombie.totalMs + 2000);
    const shatter = boss.steps.find((step) => step.action === "shatter")!;
    expect(shatter.atMs - boss.impactMs!).toBeGreaterThanOrEqual(1500);
  });

  it("takes about four and a half seconds for the boss", () => {
    const { totalMs } = cutsceneFor("hit", "witch", "enemy-falls");
    expect(totalMs).toBeGreaterThanOrEqual(4000);
    expect(totalMs).toBeLessThanOrEqual(5000);
  });

  it("cracks the boss's platform after the hit, with time to spread before she shatters", () => {
    const cutscene = cutsceneFor("hit", "witch", "enemy-falls");
    const cracks = cutscene.steps.find((step) => step.action === "platform-cracks")!;
    const shatter = cutscene.steps.find((step) => step.action === "shatter")!;
    expect(cracks.actor).toBe("effect");
    expect(cracks.atMs).toBeGreaterThan(cutscene.impactMs!);
    // The cracks take 1.4 s to spread (see fx-platform-cracks in globals.css).
    expect(shatter.atMs - cracks.atMs).toBeGreaterThanOrEqual(1400);
  });

  it("lets purple light seep through the cracks the moment she shatters", () => {
    const cutscene = cutsceneFor("hit", "witch", "enemy-falls");
    const glow = cutscene.steps.find((step) => step.action === "platform-glow")!;
    const shatter = cutscene.steps.find((step) => step.action === "shatter")!;
    expect(glow.actor).toBe("effect");
    expect(glow.atMs).toBe(shatter.atMs);
  });

  it("cracks no other platform, and none when the boss is only hit", () => {
    for (const enemy of ["slime", "zombie", "skeleton"] as const) {
      const effects = actionsOf(cutsceneFor("hit", enemy, "enemy-falls"), "effect");
      expect(effects).not.toContain("platform-cracks");
      expect(effects).not.toContain("platform-glow");
    }
    const effects = actionsOf(cutsceneFor("hit", "witch", "none"), "effect");
    expect(effects).not.toContain("platform-cracks");
    expect(effects).not.toContain("platform-glow");
  });

  it("only the boss shakes the screen", () => {
    for (const enemy of ["slime", "zombie", "skeleton"] as const) {
      expect(actionsOf(cutsceneFor("hit", enemy, "enemy-falls"), "effect")).not.toContain(
        "screen-shake",
      );
    }
  });

  it.each(ENEMIES)("the knight raises his sword after the %s is gone, and holds it", (enemy) => {
    const cutscene = cutsceneFor("hit", enemy, "enemy-falls");
    expect(actionsOf(cutscene, "knight")).toEqual(["dash-in", "swing", "return", "victory"]);
    const finish = cutscene.steps.find(
      (step) => step.actor === "enemy" && ["fall", "burst", "shatter"].includes(step.action),
    )!;
    const victory = cutscene.steps.find((step) => step.action === "victory")!;
    expect(victory.atMs).toBeGreaterThan(finish.atMs);
    // The pose stays up long enough to be seen before the cutscene ends.
    expect(cutscene.totalMs - victory.atMs).toBeGreaterThanOrEqual(500);
  });

  it("a normal hit, with no finish, never raises the sword", () => {
    expect(actionsOf(cutsceneFor("hit", "zombie", "none"), "knight")).not.toContain("victory");
  });

  it("the knight falls after the enemy's hit lands", () => {
    const cutscene = cutsceneFor("hurt", "zombie", "knight-falls");
    expect(actionsOf(cutscene, "knight")).toContain("fall");
    const fall = cutscene.steps.find((step) => step.action === "fall")!;
    expect(fall.atMs).toBeGreaterThan(cutscene.impactMs!);
  });

  it("ignores a finish that does not fit the outcome", () => {
    expect(cutsceneFor("miss", "slime", "enemy-falls")).toEqual(cutsceneFor("miss", "slime", "none"));
    expect(cutsceneFor("hit", "slime", "knight-falls")).toEqual(cutsceneFor("hit", "slime", "none"));
  });
});

describe("cutsceneFor the Zombie's ground slam", () => {
  const slam = (outcome: "dodge" | "hurt", finish: "none" | "knight-falls" = "none") =>
    cutsceneFor(outcome, "zombie", finish, true);
  const startOf = (cutscene: Cutscene, action: string) =>
    cutscene.steps.find((step) => step.action === action)!.atMs;

  it.each(["dodge", "hurt"] as const)("is its own scene when %s: it slams instead of dashing", (outcome) => {
    expect(actionsOf(slam(outcome), "enemy")).toContain("slam");
    expect(actionsOf(slam(outcome), "enemy")).not.toContain("dash");
  });

  it("without the special flag the Zombie still dashes", () => {
    expect(actionsOf(cutsceneFor("hurt", "zombie", "none"), "enemy")).toContain("dash");
    expect(actionsOf(cutsceneFor("hurt", "zombie", "none", false), "enemy")).not.toContain("slam");
  });

  it.each(["dodge", "hurt"] as const)("shakes the screen and sends out a dust ring when it lands (%s)", (outcome) => {
    const scene = slam(outcome);
    expect(actionsOf(scene, "effect")).toEqual(expect.arrayContaining(["screen-shake", "dust-ring"]));
    expect(startOf(scene, "screen-shake")).toBe(startOf(scene, "dust-ring"));
  });

  it("hurts the knight when the ring reaches him: flash, damage number and the bar draining at that moment", () => {
    const scene = slam("hurt");
    const ringReachesKnight = scene.impactMs!;
    expect(ringReachesKnight).toBeGreaterThan(startOf(scene, "dust-ring"));
    expect(startOf(scene, "flash-shake")).toBe(ringReachesKnight);
    expect(startOf(scene, "damage-number")).toBe(ringReachesKnight);
  });

  it("a dodge: the knight hops over the ring before it arrives, and nothing hurts him", () => {
    const dodged = slam("dodge");
    const hurt = slam("hurt");
    expect(actionsOf(dodged, "knight")).toEqual(["hop-over"]);
    expect(dodged.impactMs).toBeNull();
    expect(actionsOf(dodged, "effect")).not.toContain("damage-number");
    expect(startOf(dodged, "hop-over")).toBeGreaterThanOrEqual(startOf(dodged, "dust-ring"));
    expect(startOf(dodged, "hop-over")).toBeLessThan(hurt.impactMs!);
  });

  it("the Zombie leaps back to its own platform after landing", () => {
    const scene = slam("hurt");
    expect(actionsOf(scene, "enemy")).toEqual(["slam", "return"]);
    expect(startOf(scene, "return")).toBeGreaterThan(startOf(scene, "dust-ring"));
  });

  it.each(["dodge", "hurt"] as const)("stays within the 1.6 second limit for a special (%s)", (outcome) => {
    expect(slam(outcome).totalMs).toBeLessThanOrEqual(1600);
    expect(slam(outcome).totalMs).toBeGreaterThan(800); // it is a bigger moment than a normal turn
  });

  it("never schedules a step after the scene ends", () => {
    for (const outcome of ["dodge", "hurt"] as const) {
      for (const finish of ["none", "knight-falls"] as const) {
        const scene = slam(outcome, finish);
        for (const step of scene.steps) expect(step.atMs).toBeLessThanOrEqual(scene.totalMs);
      }
    }
  });

  it("the knight falls after the ring hits him, and the defeat stays under 2.5 seconds", () => {
    const scene = slam("hurt", "knight-falls");
    expect(startOf(scene, "fall")).toBeGreaterThan(scene.impactMs!);
    expect(scene.totalMs).toBeLessThanOrEqual(2500);
    expect(scene.totalMs).toBeGreaterThan(slam("hurt").totalMs);
  });

  it("the special flag changes nothing on your turn", () => {
    for (const outcome of ["hit", "miss"] as const) {
      expect(cutsceneFor(outcome, "zombie", "none", true)).toEqual(cutsceneFor(outcome, "zombie", "none"));
    }
  });
});

describe("cutsceneFor the Skeleton's triple arrow", () => {
  const barrage = (outcome: "dodge" | "hurt", finish: "none" | "knight-falls" = "none") =>
    cutsceneFor(outcome, "skeleton", finish, true);
  const startOf = (cutscene: Cutscene, action: string) =>
    cutscene.steps.find((step) => step.action === action)!.atMs;

  it.each(["dodge", "hurt"] as const)("fires one fan of three arrows, not the single arrow (%s)", (outcome) => {
    const effects = actionsOf(barrage(outcome), "effect");
    expect(effects.filter((action) => action === "triple-arrow")).toHaveLength(1);
    expect(effects).not.toContain("arrow");
  });

  it("without the special flag the Skeleton still fires its single arrow", () => {
    const normal = actionsOf(cutsceneFor("hurt", "skeleton", "none"), "effect");
    expect(normal).toContain("arrow");
    expect(normal).not.toContain("triple-arrow");
  });

  it("the Skeleton rocks back to shoot, then goes home", () => {
    expect(actionsOf(barrage("hurt"), "enemy")).toEqual(["shoot", "return"]);
  });

  it("hurts the knight when the arrows arrive: flash, damage number and the bars draining then", () => {
    const scene = barrage("hurt");
    const arrive = scene.impactMs!;
    expect(arrive).toBeGreaterThan(startOf(scene, "triple-arrow"));
    expect(startOf(scene, "flash-shake")).toBe(arrive);
    expect(startOf(scene, "damage-number")).toBe(arrive);
    expect(startOf(scene, "return")).toBeGreaterThan(arrive);
  });

  it("a dodge: the knight hops up and back well before the arrows reach his spot, and nothing hurts him", () => {
    const dodged = barrage("dodge");
    const arrive = barrage("hurt").impactMs!;
    expect(actionsOf(dodged, "knight")).toEqual(["hop-back"]);
    // He must be on his way before the first arrow reaches him, not after it has passed through.
    expect(startOf(dodged, "hop-back")).toBeLessThanOrEqual(arrive - 150);
    expect(startOf(dodged, "hop-back")).toBeGreaterThan(startOf(dodged, "triple-arrow"));
    expect(dodged.impactMs).toBeNull();
    expect(actionsOf(dodged, "effect")).not.toContain("damage-number");
  });

  it("a dodge lasts until the arrows that flew past him have gone, and until his hop is over", () => {
    // Fired at 0.3 s; on a dodge they fly on to the stage's left edge at the same speed as a hit
    // (0.66 s instead of 0.4 s), and his hop back takes 0.5 s from when it starts.
    const dodged = barrage("dodge");
    expect(dodged.totalMs).toBeGreaterThanOrEqual(300 + 660);
    expect(dodged.totalMs).toBeGreaterThanOrEqual(startOf(dodged, "hop-back") + 500);
  });

  it.each(["dodge", "hurt"] as const)("is a bigger moment than a normal turn but within 1.6 seconds (%s)", (outcome) => {
    expect(barrage(outcome).totalMs).toBeGreaterThan(800);
    expect(barrage(outcome).totalMs).toBeLessThanOrEqual(1600);
  });

  it("never schedules a step after the scene ends", () => {
    for (const outcome of ["dodge", "hurt"] as const) {
      for (const finish of ["none", "knight-falls"] as const) {
        const scene = barrage(outcome, finish);
        for (const step of scene.steps) expect(step.atMs).toBeLessThanOrEqual(scene.totalMs);
      }
    }
  });

  it("the knight falls after the arrows hit him, and the defeat stays under 2.5 seconds", () => {
    const scene = barrage("hurt", "knight-falls");
    expect(startOf(scene, "fall")).toBeGreaterThan(scene.impactMs!);
    expect(scene.totalMs).toBeLessThanOrEqual(2500);
    expect(scene.totalMs).toBeGreaterThan(barrage("hurt").totalMs);
  });

  it("the special flag changes nothing on your turn", () => {
    for (const outcome of ["hit", "miss"] as const) {
      expect(cutsceneFor(outcome, "skeleton", "none", true)).toEqual(
        cutsceneFor(outcome, "skeleton", "none"),
      );
    }
  });
});

describe("cutsceneFor the Witch's summon", () => {
  const summon = (outcome: "dodge" | "hurt", finish: "none" | "knight-falls" = "none") =>
    cutsceneFor(outcome, "witch", finish, true);
  const startOf = (cutscene: Cutscene, action: string) =>
    cutscene.steps.find((step) => step.action === action)!.atMs;

  it.each(["dodge", "hurt"] as const)("is its own scene when %s: she summons instead of casting a bolt", (outcome) => {
    const scene = summon(outcome);
    expect(actionsOf(scene, "enemy")).toContain("summon");
    expect(actionsOf(scene, "enemy")).not.toContain("cast");
    expect(actionsOf(scene, "effect")).not.toContain("bolt");
  });

  it("without the special flag the Witch still casts her bolt", () => {
    const normal = cutsceneFor("hurt", "witch", "none");
    expect(actionsOf(normal, "enemy")).toContain("cast");
    expect(actionsOf(normal, "effect")).toContain("bolt");
    expect(actionsOf(normal, "effect")).not.toContain("grasping-arms");
  });

  it.each(["dodge", "hurt"] as const)(
    "the platform glows as she raises her staff, then the arms rise before they grab (%s)",
    (outcome) => {
      const scene = summon(outcome);
      const grab = summon("hurt").impactMs!;
      expect(startOf(scene, "summon")).toBe(0);
      expect(startOf(scene, "summon-glow")).toBe(0);
      expect(startOf(scene, "grasping-arms")).toBeGreaterThan(startOf(scene, "summon-glow"));
      // The arms need time to be seen coming up before they close.
      expect(startOf(scene, "grasping-arms")).toBeLessThanOrEqual(grab - 200);
    },
  );

  it("hurts the knight when the arms close: he is dragged down, with a damage number and the bar draining then", () => {
    const scene = summon("hurt");
    const grab = scene.impactMs!;
    expect(actionsOf(scene, "knight")).toEqual(["dragged"]);
    expect(startOf(scene, "dragged")).toBe(grab);
    expect(startOf(scene, "damage-number")).toBe(grab);
  });

  it("a dodge: the knight leaps straight up before the arms close, and nothing hurts him", () => {
    const dodged = summon("dodge");
    const grab = summon("hurt").impactMs!;
    expect(actionsOf(dodged, "knight")).toEqual(["leap-up"]);
    // He must be off the ground before the hands close, and only after they have started to rise.
    expect(startOf(dodged, "leap-up")).toBeLessThanOrEqual(grab - 150);
    expect(startOf(dodged, "leap-up")).toBeGreaterThan(startOf(dodged, "grasping-arms"));
    expect(dodged.impactMs).toBeNull();
    expect(actionsOf(dodged, "effect")).not.toContain("damage-number");
  });

  it("a dodge lasts until his leap is over", () => {
    // The leap takes 0.8 s from when it starts (fx-knight-leap-up), hanging over the closing hands.
    const dodged = summon("dodge");
    expect(dodged.totalMs).toBeGreaterThanOrEqual(startOf(dodged, "leap-up") + 800);
  });

  it.each(["dodge", "hurt"] as const)("the Witch lowers her staff after the arms have closed (%s)", (outcome) => {
    const scene = summon(outcome);
    expect(actionsOf(scene, "enemy")).toEqual(["summon", "return"]);
    expect(startOf(scene, "return")).toBeGreaterThan(summon("hurt").impactMs!);
  });

  it.each(["dodge", "hurt"] as const)("is a bigger moment than a normal turn but within 1.6 seconds (%s)", (outcome) => {
    expect(summon(outcome).totalMs).toBeGreaterThan(800);
    expect(summon(outcome).totalMs).toBeLessThanOrEqual(1600);
  });

  it("never schedules a step after the scene ends", () => {
    for (const outcome of ["dodge", "hurt"] as const) {
      for (const finish of ["none", "knight-falls"] as const) {
        const scene = summon(outcome, finish);
        for (const step of scene.steps) expect(step.atMs).toBeLessThanOrEqual(scene.totalMs);
      }
    }
  });

  it("the knight falls after the arms drag him, and the defeat stays under 2.5 seconds", () => {
    const scene = summon("hurt", "knight-falls");
    expect(startOf(scene, "fall")).toBeGreaterThan(scene.impactMs!);
    expect(scene.totalMs).toBeLessThanOrEqual(2500);
    expect(scene.totalMs).toBeGreaterThan(summon("hurt").totalMs);
  });

  it("the special flag changes nothing on your turn", () => {
    for (const outcome of ["hit", "miss"] as const) {
      expect(cutsceneFor(outcome, "witch", "none", true)).toEqual(cutsceneFor(outcome, "witch", "none"));
    }
  });
});

describe("cutsceneFor the Slime's explosion", () => {
  // The explosion ends the fight whether you dodge or not, so a cleared room ("enemy-falls")
  // comes with a dodge as well as with a hit.
  const explosion = (
    outcome: "dodge" | "hurt",
    finish: "enemy-falls" | "knight-falls" = "enemy-falls",
  ) => cutsceneFor(outcome, "slime", finish, true);
  const startOf = (cutscene: Cutscene, action: string) =>
    cutscene.steps.find((step) => step.action === action)!.atMs;

  it.each(["dodge", "hurt"] as const)("charges and blows up instead of engulfing (%s)", (outcome) => {
    expect(actionsOf(explosion(outcome), "enemy")).toEqual(["charge"]);
    expect(actionsOf(explosion(outcome), "effect")).toContain("explosion");
  });

  it("without the special flag the Slime still engulfs, and a dodge ignores the finish", () => {
    expect(actionsOf(cutsceneFor("hurt", "slime", "none"), "enemy")).toContain("engulf");
    expect(cutsceneFor("dodge", "slime", "enemy-falls")).toEqual(cutsceneFor("dodge", "slime", "none"));
  });

  it.each(["dodge", "hurt"] as const)(
    "the blast is the impact in both outcomes, so the Slime's bar drains then (%s)",
    (outcome) => {
      const scene = explosion(outcome);
      expect(scene.impactMs).toBe(startOf(scene, "explosion"));
      expect(scene.impactMs).toBeGreaterThan(startOf(scene, "charge"));
      expect(startOf(scene, "screen-flash")).toBe(scene.impactMs);
      expect(startOf(scene, "screen-shake")).toBe(scene.impactMs);
    },
  );

  it.each([
    ["dodge", "enemy-falls"],
    ["hurt", "enemy-falls"],
    ["hurt", "knight-falls"],
  ] as const)(
    "goo splatters on the screen once, just after the blast (%s, %s)",
    (outcome, finish) => {
      const scene = explosion(outcome, finish);
      const splats = scene.steps.filter((step) => step.action === "goo-splat");
      expect(splats).toHaveLength(1);
      expect(splats[0].actor).toBe("effect");
      expect(splats[0].atMs).toBeGreaterThan(scene.impactMs!);
      expect(splats[0].atMs - scene.impactMs!).toBeLessThanOrEqual(200);
    },
  );

  it.each(["dodge", "hurt"] as const)(
    "the scene lasts 1.6 seconds so the drips have time to run off the screen (%s)",
    (outcome) => {
      expect(explosion(outcome).totalMs).toBe(1600);
    },
  );

  it("hurt: the knight flashes and a damage number floats up at the blast", () => {
    const scene = explosion("hurt");
    expect(startOf(scene, "flash-shake")).toBe(scene.impactMs);
    expect(startOf(scene, "damage-number")).toBe(scene.impactMs);
  });

  it("dodge: the knight leaps up and back before the blast, and nothing hurts him", () => {
    const scene = explosion("dodge");
    expect(actionsOf(scene, "knight")).toEqual(["hop-back", "victory"]);
    expect(startOf(scene, "hop-back")).toBeLessThan(scene.impactMs!);
    expect(startOf(scene, "hop-back")).toBeGreaterThan(startOf(scene, "charge"));
    expect(actionsOf(scene, "effect")).not.toContain("damage-number");
    expect(actionsOf(scene, "knight")).not.toContain("flash-shake");
  });

  it.each(["dodge", "hurt"] as const)(
    "the knight raises his sword after the blast and the scene stays within 1.6 seconds (%s)",
    (outcome) => {
      const scene = explosion(outcome);
      expect(startOf(scene, "victory")).toBeGreaterThan(scene.impactMs!);
      expect(scene.totalMs).toBeGreaterThan(800);
      expect(scene.totalMs).toBeLessThanOrEqual(1600);
    },
  );

  it("a hit that knocks him out: he falls after the blast, with no victory pose", () => {
    const scene = explosion("hurt", "knight-falls");
    expect(actionsOf(scene, "knight")).toEqual(["flash-shake", "fall"]);
    expect(startOf(scene, "fall")).toBeGreaterThan(scene.impactMs!);
    expect(scene.totalMs).toBeLessThanOrEqual(2500);
  });

  it("never schedules a step after the scene ends", () => {
    for (const outcome of ["dodge", "hurt"] as const) {
      for (const finish of ["enemy-falls", "knight-falls"] as const) {
        const scene = explosion(outcome, finish);
        for (const step of scene.steps) expect(step.atMs).toBeLessThanOrEqual(scene.totalMs);
      }
    }
  });

  it("the special flag changes nothing on your turn", () => {
    for (const outcome of ["hit", "miss"] as const) {
      expect(cutsceneFor(outcome, "slime", "none", true)).toEqual(cutsceneFor(outcome, "slime", "none"));
    }
  });
});

describe("cutsceneFor the poison tick", () => {
  const SURVIVES = { kills: false };
  const KILLS = { kills: true };

  it("has no tick unless asked for, and then changes nothing", () => {
    for (const enemy of ENEMIES) {
      for (const outcome of OUTCOMES) {
        const plain = cutsceneFor(outcome, enemy, "none");
        expect(plain.poisonImpactMs).toBeNull();
        expect(actionsOf(plain, "knight")).not.toContain("poison-flash");
        expect(actionsOf(plain, "effect")).not.toContain("poison-number");
      }
    }
  });

  it.each(["dodge", "hurt"] as const)("a %s with a tick plays the normal scene first, then the tick", (outcome) => {
    const plain = cutsceneFor(outcome, "skeleton", "none", true);
    const withTick = cutsceneFor(outcome, "skeleton", "none", true, SURVIVES);

    const tickMs = withTick.poisonImpactMs!;
    expect(tickMs).toBeGreaterThanOrEqual(plain.totalMs);
    expect(withTick.impactMs).toBe(plain.impactMs);
    expect(withTick.totalMs).toBeGreaterThan(tickMs);
    expect(withTick.steps.slice(0, plain.steps.length)).toEqual(plain.steps);

    const tickSteps = withTick.steps.slice(plain.steps.length);
    expect(tickSteps).toContainEqual({ atMs: tickMs, actor: "knight", action: "poison-flash" });
    expect(tickSteps).toContainEqual({ atMs: tickMs, actor: "effect", action: "poison-number" });
  });

  it("the tick waits until the hit's health bar has finished draining, plus a rest", () => {
    const hurt = cutsceneFor("hurt", "skeleton", "none", true, SURVIVES);
    expect(hurt.poisonImpactMs).toBeGreaterThanOrEqual(
      hurt.impactMs! + HIT_DRAIN_MS + POISON_PAUSE_MS,
    );
    // A dodge has no hit to wait for.
    const dodge = cutsceneFor("dodge", "skeleton", "none", true, SURVIVES);
    expect(dodge.poisonImpactMs).toBe(cutsceneFor("dodge", "skeleton", "none", true).totalMs);
  });

  it("the wait from a hit to its poison tick is the bar's drain plus the rest", () => {
    expect(poisonTickAfterHitMs(0)).toBe(HIT_DRAIN_MS + POISON_PAUSE_MS);
    expect(poisonTickAfterHitMs(300)).toBe(300 + HIT_DRAIN_MS + POISON_PAUSE_MS);
  });

  it("a hit's tick lands exactly that wait after the hit, in every enemy's scene", () => {
    for (const enemy of ENEMIES) {
      const hurt = cutsceneFor("hurt", enemy, "none", false, SURVIVES);
      expect(hurt.poisonImpactMs).toBe(poisonTickAfterHitMs(hurt.impactMs!));
    }
  });

  it("the tick itself takes at most half a second and never runs past the end", () => {
    for (const outcome of ["dodge", "hurt"] as const) {
      const withTick = cutsceneFor(outcome, "skeleton", "none", false, SURVIVES);
      expect(withTick.totalMs - withTick.poisonImpactMs!).toBeLessThanOrEqual(500);
      for (const step of withTick.steps) expect(step.atMs).toBeLessThanOrEqual(withTick.totalMs);
    }
  });

  it.each(["dodge", "hurt"] as const)("a tick that knocks you out makes the knight fall after it, on a %s", (outcome) => {
    const scene = cutsceneFor(outcome, "skeleton", "knight-falls", true, KILLS);

    const fall = scene.steps.find((entry) => entry.action === "fall");
    expect(fall).toBeDefined();
    expect(scene.poisonImpactMs).not.toBeNull();
    expect(fall!.atMs).toBeGreaterThan(scene.poisonImpactMs!);
    expect(actionsOf(scene, "knight").filter((action) => action === "fall")).toHaveLength(1);
    expect(scene.totalMs).toBeGreaterThan(fall!.atMs);
    for (const step of scene.steps) expect(step.atMs).toBeLessThanOrEqual(scene.totalMs);
  });

  it("a hit that does not knock you out leaves the knight standing after the tick", () => {
    const scene = cutsceneFor("hurt", "skeleton", "none", false, SURVIVES);
    expect(actionsOf(scene, "knight")).not.toContain("fall");
  });

  it("the tick never plays on your own turn", () => {
    for (const outcome of ["hit", "miss"] as const) {
      expect(cutsceneFor(outcome, "skeleton", "none", false, SURVIVES).poisonImpactMs).toBeNull();
    }
  });
});

describe("stillScene", () => {
  it("has nothing moving in it, and its hit is at the very start", () => {
    for (const hasPoisonTick of [false, true]) {
      const scene = stillScene(hasPoisonTick);
      expect(scene.steps).toEqual([]);
      expect(scene.impactMs).toBe(0);
    }
  });

  it("is over at once when no poison tick follows", () => {
    const scene = stillScene(false);
    expect(scene.poisonImpactMs).toBeNull();
    expect(scene.totalMs).toBe(0);
  });

  it("lands the poison tick after the hit's drain and the rest, and lasts exactly until then", () => {
    const scene = stillScene(true);
    expect(scene.poisonImpactMs).toBe(poisonTickAfterHitMs(0));
    expect(scene.totalMs).toBe(poisonTickAfterHitMs(0));
  });
});

describe("playbackAt", () => {
  it("shows nobody acting and nothing landed before a scene's first step", () => {
    const scene = cutsceneFor("hurt", "skeleton", "none");
    expect(playbackAt(scene, -1)).toEqual({
      knight: null,
      enemy: null,
      effects: [],
      impacted: false,
      poisonLanded: false,
    });
  });

  it("lands the hit at the scene's impact time, not before", () => {
    const scene = cutsceneFor("hurt", "skeleton", "none");
    expect(playbackAt(scene, scene.impactMs! - 1).impacted).toBe(false);
    expect(playbackAt(scene, scene.impactMs!).impacted).toBe(true);
  });

  it("lands the poison at its own time, after the hit", () => {
    const scene = cutsceneFor("hurt", "skeleton", "none", false, { kills: false });
    expect(playbackAt(scene, scene.poisonImpactMs! - 1)).toMatchObject({
      impacted: true,
      poisonLanded: false,
    });
    expect(playbackAt(scene, scene.poisonImpactMs!).poisonLanded).toBe(true);
  });

  it("never lands a hit or a poison tick the scene does not have", () => {
    const dodge = cutsceneFor("dodge", "skeleton", "none");
    expect(playbackAt(dodge, dodge.totalMs)).toMatchObject({ impacted: false, poisonLanded: false });
  });

  it("gives each fighter their latest action and every effect started so far", () => {
    const scene = cutsceneFor("hit", "zombie", "none");
    const atEnd = playbackAt(scene, scene.totalMs);
    expect(atEnd.knight).toBe(actionsOf(scene, "knight").at(-1));
    expect(atEnd.enemy).toBe(actionsOf(scene, "enemy").at(-1));
    expect(atEnd.effects).toEqual(actionsOf(scene, "effect"));
  });
});

describe("finishAfter", () => {
  it("the enemy falls when the room is cleared, or the dungeon is won on the boss", () => {
    expect(finishAfter("room-cleared")).toBe("enemy-falls");
    expect(finishAfter("won")).toBe("enemy-falls");
  });

  it("the knight falls when the run is lost", () => {
    expect(finishAfter("lost")).toBe("knight-falls");
  });

  it("nobody falls while the run goes on", () => {
    expect(finishAfter("playing")).toBe("none");
  });
});

describe("finishToShow", () => {
  const SETTLED = { animatedScenePlaying: false, poisonPending: false };

  it("shows nobody down while a cutscene plays, because the scene shows the fall", () => {
    expect(finishToShow("lost", { ...SETTLED, animatedScenePlaying: true })).toBe("none");
    expect(finishToShow("room-cleared", { ...SETTLED, animatedScenePlaying: true })).toBe("none");
  });

  it("keeps the knight standing while the poison that knocks him out has not landed yet", () => {
    expect(finishToShow("lost", { ...SETTLED, poisonPending: true })).toBe("none");
  });

  it("shows the knight down once the poison has landed", () => {
    expect(finishToShow("lost", SETTLED)).toBe("knight-falls");
  });

  it("shows a beaten enemy down, and nobody while the run goes on", () => {
    expect(finishToShow("room-cleared", SETTLED)).toBe("enemy-falls");
    expect(finishToShow("won", SETTLED)).toBe("enemy-falls");
    expect(finishToShow("playing", SETTLED)).toBe("none");
  });
});
