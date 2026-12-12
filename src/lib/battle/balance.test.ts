/**
 * Plays many simulated runs to check the settings feel right: how many questions
 * each room uses, how often a player at a given accuracy wins, and whether the
 * boss has enough fresh or missed questions. The random numbers use fixed seeds,
 * so the results are the same every run and the tests never fail at random. The
 * whole file takes about 0.2 seconds. Print the table with:
 *
 *   BALANCE_TABLE=1 npx vitest run src/lib/battle/balance.test.ts --reporter verbose
 */
import { describe, expect, it } from "vitest";
import { withIds } from "@/lib/questions/sets";
import { answer, nextRoom, startRun, type QuestionReason } from "./engine";
import { BATTLE_SETTINGS, type BattleSettings } from "./settings";

/** A small seeded random number generator, so the simulation gives the same numbers every time. */
function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The set a finished dungeon has: 6 easy, 6 medium and 18 hard questions. */
const questions = withIds(
  (["easy", "medium", "hard"] as const).flatMap((difficulty, level) =>
    Array.from({ length: [6, 6, 18][level] }, (_, index) => ({
      question: `${difficulty} question ${index}?`,
      choices: ["Right", "Wrong A", "Wrong B", "Wrong C"],
      correctIndex: 0,
      explanation: "Because the notes say so.",
      topic: "Topic",
      difficulty,
    })),
  ),
);

const ROOM_COUNT = BATTLE_SETTINGS.rooms.length;

/** The real settings with the special attacks switched on, so this file does not depend on the real switch. */
const SPECIALS_ON: BattleSettings = { ...BATTLE_SETTINGS, specialsEnabled: true };

/** The real settings with the special attacks switched off, so this file does not depend on the real switch. */
const SPECIALS_OFF: BattleSettings = { ...BATTLE_SETTINGS, specialsEnabled: false };

function simulate(accuracy: number, runs: number, seed: number, settings: BattleSettings) {
  const random = seededRandom(seed);
  const answersRandom = seededRandom(seed + 1);
  const options = { random, settings };
  let wins = 0;
  const askedPerRoom = Array<number>(ROOM_COUNT).fill(0);
  const specialsInRoom = Array<number>(ROOM_COUNT).fill(0);
  const lossesInRoom = Array<number>(ROOM_COUNT).fill(0);
  let slimeExplosions = 0;
  const bossReasons: Record<QuestionReason, number> = {
    fresh: 0,
    "missed-earlier": 0,
    "repeat-room": 0,
    "repeat-any": 0,
  };
  const reachedRoom = Array<number>(ROOM_COUNT).fill(0);

  for (let run = 0; run < runs; run++) {
    let state = startRun(questions, options);
    reachedRoom[0] += 1;
    while (state.status === "playing" || state.status === "room-cleared") {
      if (state.status === "room-cleared") {
        state = nextRoom(state, questions, options);
        reachedRoom[state.roomIndex] += 1;
        continue;
      }
      const { question, reason } = state.asking!;
      const roomIndex = state.roomIndex;
      askedPerRoom[roomIndex] += 1;
      if (roomIndex === ROOM_COUNT - 1) bossReasons[reason] += 1;
      const isRight = answersRandom() < accuracy;
      const choice = isRight ? question.correctIndex : (question.correctIndex + 1) % 4;
      state = answer(state, questions, choice, options);
      if (state.lastResult?.special) {
        specialsInRoom[roomIndex] += 1;
        if (roomIndex === 0) slimeExplosions += 1;
      }
    }
    if (state.status === "won") wins += 1;
    if (state.status === "lost") lossesInRoom[state.roomIndex] += 1;
  }

  const losses = runs - wins;

  return {
    winRate: wins / runs,
    // The Slime explodes at most once per fight, so this is the share of Slime fights with an explosion.
    slimeExplodedRate: slimeExplosions / Math.max(1, reachedRoom[0]),
    specialsPerRoom: specialsInRoom.map((total, room) => total / Math.max(1, reachedRoom[room])),
    // Which room each lost run ended in, as a share of all runs that lost.
    lossShare: lossesInRoom.map((total) => total / Math.max(1, losses)),
    // Averaged over the runs that reached each room.
    perRoom: askedPerRoom.map((total, room) => total / Math.max(1, reachedRoom[room])),
    boss: Object.fromEntries(
      Object.entries(bossReasons).map(([reason, total]) => [
        reason,
        total / Math.max(1, reachedRoom[ROOM_COUNT - 1]),
      ]),
    ) as Record<QuestionReason, number>,
  };
}

const RUNS = 3000;
const ACCURACIES = [1, 0.9, 0.75, 0.6, 0.5];

const results = new Map(ACCURACIES.map((accuracy, i) => [accuracy, simulate(accuracy, RUNS, 100 + i, SPECIALS_OFF)]));

describe("balance (simulated runs)", () => {
  it("prints the expected questions per room", () => {
    const rows = ACCURACIES.map((accuracy) => {
      const result = results.get(accuracy)!;
      const total = result.perRoom.reduce((sum, count) => sum + count, 0);
      return {
        accuracy: `${Math.round(accuracy * 100)}%`,
        "win rate": `${Math.round(result.winRate * 100)}%`,
        "room 1": result.perRoom[0].toFixed(1),
        "room 2": result.perRoom[1].toFixed(1),
        "room 3": result.perRoom[2].toFixed(1),
        boss: result.perRoom[3].toFixed(1),
        "boss fresh": result.boss.fresh.toFixed(1),
        "boss missed": result.boss["missed-earlier"].toFixed(1),
        "boss repeats": (result.boss["repeat-room"] + result.boss["repeat-any"]).toFixed(1),
        total: total.toFixed(1),
      };
    });
    if (process.env.BALANCE_TABLE === "1") console.table(rows);
    expect(rows).toHaveLength(ACCURACIES.length);
  });

  it("a perfect player always escapes", () => {
    expect(results.get(1)!.winRate).toBe(1);
  });

  it("a player who knows most of the material usually escapes", () => {
    expect(results.get(0.75)!.winRate).toBeGreaterThan(0.6);
  });

  it("a player who guesses on every question usually does not", () => {
    expect(simulate(0.25, 1000, 7, SPECIALS_OFF).winRate).toBeLessThan(0.1);
  });
});

describe("balance with special attacks on (simulated runs)", () => {
  const specialResults = new Map(
    ACCURACIES.map((accuracy, i) => [accuracy, simulate(accuracy, RUNS, 100 + i, SPECIALS_ON)]),
  );

  it("prints the expected specials per room", () => {
    const rows = ACCURACIES.map((accuracy) => {
      const result = specialResults.get(accuracy)!;
      return {
        accuracy: `${Math.round(accuracy * 100)}%`,
        "win rate": `${Math.round(result.winRate * 100)}%`,
        "Slime explodes": `${Math.round(result.slimeExplodedRate * 100)}%`,
        "Zombie specials": result.specialsPerRoom[1].toFixed(2),
        "Skeleton specials": result.specialsPerRoom[2].toFixed(2),
        "Witch specials": result.specialsPerRoom[3].toFixed(2),
        "lost in Slime": `${Math.round(result.lossShare[0] * 100)}%`,
        "lost in Zombie": `${Math.round(result.lossShare[1] * 100)}%`,
        "lost in Skeleton": `${Math.round(result.lossShare[2] * 100)}%`,
        "lost in Witch": `${Math.round(result.lossShare[3] * 100)}%`,
      };
    });
    if (process.env.BALANCE_TABLE === "1") console.table(rows);
    expect(rows).toHaveLength(ACCURACIES.length);
  });

  it("a perfect player still always escapes, because a right answer dodges every special", () => {
    expect(specialResults.get(1)!.winRate).toBe(1);
  });

  it("specials actually happen in every room when they are on", () => {
    const result = specialResults.get(0.75)!;
    expect(result.slimeExplodedRate).toBeGreaterThan(0);
    for (const room of [1, 2, 3]) expect(result.specialsPerRoom[room]).toBeGreaterThan(0);
  });

  it("no special attacks are counted when they are off", () => {
    const result = results.get(0.75)!;
    expect(result.slimeExplodedRate).toBe(0);
    expect(result.specialsPerRoom).toEqual([0, 0, 0, 0]);
  });

  it("specials make a shaky player lose more often", () => {
    expect(specialResults.get(0.6)!.winRate).toBeLessThan(results.get(0.6)!.winRate);
  });

});

/**
 * The most health a streak of wrong answers on enemy turns can cost in a room, with every roll at
 * its highest. Specials never come twice in a row, so the worst streak is special, normal, special.
 * Poison ticks after each enemy turn while it lasts, whether it came in from the room before or
 * from this room's own special, and a new poisoning starts the count over, as in the engine. It is
 * an upper bound: the Slime, for one, can only explode once.
 */
function worstWrongStreak(settings: BattleSettings, roomIndex: number, wrongAnswers: number) {
  const room = settings.rooms[roomIndex];
  let poison = settings.rooms[roomIndex - 1]?.special.poison;
  let poisonTurnsLeft = poison?.turns ?? 0;
  let total = 0;
  for (let turn = 0; turn < wrongAnswers; turn++) {
    const isSpecial = turn % 2 === 0;
    total += isSpecial ? room.special.damage.max : settings.enemyDamage.max;
    if (poison && poisonTurnsLeft > 0) {
      total += poison.damage.max;
      poisonTurnsLeft -= 1;
    }
    if (isSpecial && room.special.poison) {
      poison = room.special.poison;
      poisonTurnsLeft = poison.turns;
    }
  }
  return total;
}

/** True when poison can be at work in the room: its own special poisons, or the room before's does. */
function hasPoison(settings: BattleSettings, roomIndex: number) {
  const rooms = settings.rooms;
  return Boolean(rooms[roomIndex].special.poison ?? rooms[roomIndex - 1]?.special.poison);
}

describe("wrong answers in a row, with special attacks on", () => {
  const roomIndexes = SPECIALS_ON.rooms.map((_, index) => index);

  it("counts the Skeleton's poison: arrow, then a hit and a tick, then an arrow and a tick", () => {
    const skeleton = SPECIALS_ON.rooms[2].special;
    expect(worstWrongStreak(SPECIALS_ON, 2, 3)).toBe(
      2 * skeleton.damage.max + SPECIALS_ON.enemyDamage.max + 2 * skeleton.poison!.damage.max,
    );
  });

  it.each(roomIndexes)("two in a row never end a run from full health (room index %i)", (roomIndex) => {
    expect(worstWrongStreak(SPECIALS_ON, roomIndex, 2)).toBeLessThan(SPECIALS_ON.playerMaxHp);
  });

  // Navin's rule (2026-11-11): three in a row may end a run where poison is at work (the
  // Skeleton's room and the Witch's after it), because those are the last two rooms. Nothing is
  // asserted for them, so tuning the poison cannot break this test.
  it.each(roomIndexes.filter((roomIndex) => !hasPoison(SPECIALS_ON, roomIndex)))(
    "three in a row never end a run from full health where there is no poison (room index %i)",
    (roomIndex) => {
      expect(worstWrongStreak(SPECIALS_ON, roomIndex, 3)).toBeLessThan(SPECIALS_ON.playerMaxHp);
    },
  );
});
