import { describe, expect, it } from "vitest";
import { answer, startRun } from "./engine";
import { BATTLE_SETTINGS } from "./settings";
import { alwaysSpecialSettings, isAlwaysSpecialsRequested } from "./specialsSwitch";
import { withIds } from "@/lib/questions/sets";

const development = { isProduction: false };

/** A finished dungeon's worth of questions (6 of each level) whose right answer is always the first choice. */
function sampleQuestions() {
  return withIds(
    (["easy", "medium", "hard"] as const).flatMap((difficulty) =>
      Array.from({ length: 6 }, (_, index) => ({
        question: `${difficulty} question ${index}?`,
        choices: ["Right", "Wrong A", "Wrong B", "Wrong C"],
        correctIndex: 0,
        explanation: "Because.",
        topic: "Topic",
        difficulty,
      })),
    ),
  );
}

describe("isAlwaysSpecialsRequested", () => {
  it("is true only for ?special=always in development", () => {
    expect(isAlwaysSpecialsRequested("always", development)).toBe(true);
  });

  it("is ignored in a production build", () => {
    expect(isAlwaysSpecialsRequested("always", { isProduction: true })).toBe(false);
  });

  it("ignores anything else", () => {
    for (const value of [undefined, "", "Always", "never", "1", ["always"], ["always", "always"]]) {
      expect(isAlwaysSpecialsRequested(value, development)).toBe(false);
    }
  });
});

describe("alwaysSpecialSettings", () => {
  const forced = alwaysSpecialSettings();

  it("turns special attacks on", () => {
    expect(forced.specialsEnabled).toBe(true);
  });

  it("makes every chance-based special certain and never capped", () => {
    for (const room of forced.rooms) {
      if (room.special.trigger.kind === "chance") {
        expect(room.special.trigger.chance).toBe(1);
        expect(room.special.trigger.maxPerRoom).toBe(Infinity);
      }
    }
  });

  it("leaves the Slime on its low-health trigger and every other number as it was", () => {
    expect(forced.rooms[0].special.trigger).toEqual(BATTLE_SETTINGS.rooms[0].special.trigger);
    expect(forced.playerMaxHp).toBe(BATTLE_SETTINGS.playerMaxHp);
    expect(forced.rooms.map((room) => room.special.damage)).toEqual(
      BATTLE_SETTINGS.rooms.map((room) => room.special.damage),
    );
  });

  it("does not change the real settings", () => {
    const before = structuredClone(BATTLE_SETTINGS);
    alwaysSpecialSettings();
    alwaysSpecialSettings({ ...BATTLE_SETTINGS, specialsEnabled: false });
    expect(BATTLE_SETTINGS).toEqual(before);
    expect(BATTLE_SETTINGS.rooms[1].special.trigger).toMatchObject({ kind: "chance", chance: 0.5 });
  });

  it("starts the Slime low enough that any one hit leaves it alive and ready to explode", () => {
    const slime = forced.rooms[0];
    if (slime.special.trigger.kind !== "low-health") throw new Error("the first room is the Slime's");
    expect(slime.enemyHp - forced.playerDamage.max).toBeGreaterThan(0);
    expect(slime.enemyHp - forced.playerDamage.min).toBeLessThanOrEqual(slime.special.trigger.atOrBelow);
  });

  it("leaves every other room's health, and the real Slime's, as they were", () => {
    const realSlimeHp = BATTLE_SETTINGS.rooms[0].enemyHp;
    expect(forced.rooms[0].enemyHp).toBeLessThan(realSlimeHp);
    expect(forced.rooms.slice(1).map((room) => room.enemyHp)).toEqual(
      BATTLE_SETTINGS.rooms.slice(1).map((room) => room.enemyHp),
    );
    alwaysSpecialSettings();
    expect(BATTLE_SETTINGS.rooms[0].enemyHp).toBe(realSlimeHp);
  });

  it("in a real run, one right answer leaves the Slime alive and on its explosion trigger", () => {
    const questions = sampleQuestions();
    const trigger = forced.rooms[0].special.trigger;
    if (trigger.kind !== "low-health") throw new Error("the first room is the Slime's");
    // The lowest, middle and highest rolls: the smallest hit, a middle one and the biggest.
    for (const roll of [0, 0.5, 0.999999]) {
      const options = { random: () => roll, settings: forced };
      const started = startRun(questions, options);
      const hit = answer(started, questions, started.asking!.question.correctIndex, options);
      expect(hit.enemyHp).toBeGreaterThan(0);
      expect(hit.enemyHp).toBeLessThanOrEqual(trigger.atOrBelow);
    }
  });

  it("makes the Slime explode on its very first enemy turn, whatever the hit rolled", () => {
    const questions = sampleQuestions();
    for (const roll of [0, 0.5, 0.999999]) {
      const options = { random: () => roll, settings: forced };
      let state = startRun(questions, options);
      state = answer(state, questions, state.asking!.question.correctIndex, options); // hit
      expect(state.turn).toBe("defend");
      expect(state.asking?.special).toBe(true);
    }
  });

  it("makes the Zombie's second enemy turn a special even when the dice say no", () => {
    const questions = sampleQuestions();
    const highest = () => 0.999999;
    const options = { random: highest, settings: forced };
    let state = startRun(questions, options, 1);
    state = answer(state, questions, state.asking!.question.correctIndex, options); // hit
    expect(state.asking?.special).toBe(false); // a room's first enemy turn is never a special
    state = answer(state, questions, state.asking!.question.correctIndex, options); // dodge
    state = answer(state, questions, state.asking!.question.correctIndex, options); // hit
    expect(state.turn).toBe("defend");
    expect(state.asking?.special).toBe(true);
  });
});
