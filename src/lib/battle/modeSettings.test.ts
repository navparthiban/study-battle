import { describe, expect, it } from "vitest";
import type { Difficulty } from "@/lib/questions/questions";
import { withIds } from "@/lib/questions/sets";
import { answer, nextRoom, startRun } from "./engine";
import { settingsForMode } from "./modeSettings";
import { BATTLE_SETTINGS } from "./settings";

/** A small seeded random number generator, so the simulated runs are the same every time. */
function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function poolWith(counts: Record<Difficulty, number>) {
  return withIds(
    (["easy", "medium", "hard"] as const).flatMap((difficulty) =>
      Array.from({ length: counts[difficulty] }, (_, index) => ({
        question: `${difficulty} question ${index}?`,
        choices: ["Right", "Wrong A", "Wrong B", "Wrong C"],
        correctIndex: 0,
        explanation: "Because the notes say so.",
        topic: "Topic",
        difficulty,
      })),
    ),
  );
}

describe("settingsForMode", () => {
  it("normal returns the very same settings", () => {
    expect(settingsForMode("normal")).toBe(BATTLE_SETTINGS);
    const custom = { ...BATTLE_SETTINGS };
    expect(settingsForMode("normal", custom)).toBe(custom);
  });

  for (const level of ["easy", "medium", "hard"] as const) {
    describe(`${level} mode`, () => {
      const settings = settingsForMode(level);

      it("asks that level in every room, and on every special", () => {
        for (const room of settings.rooms) {
          expect(room.difficulty).toBe(level);
          expect(room.special.questionDifficulty).toBe(level);
        }
      });

      it("changes nothing else", () => {
        const { rooms: changedRooms, ...changedTop } = settings;
        const { rooms: originalRooms, ...originalTop } = BATTLE_SETTINGS;
        expect(changedTop).toEqual(originalTop);
        expect(changedRooms).toHaveLength(originalRooms.length);
        changedRooms.forEach((room, index) => {
          const original = originalRooms[index];
          expect(room.enemyName).toBe(original.enemyName);
          expect(room.character).toBe(original.character);
          expect(room.enemyHp).toBe(original.enemyHp);
          const { questionDifficulty: changedLevel, ...changedSpecial } = room.special;
          const { questionDifficulty: originalLevel, ...originalSpecial } = original.special;
          expect(changedLevel).toBe(level);
          expect(originalLevel).toBeDefined();
          expect(changedSpecial).toEqual(originalSpecial);
        });
      });

      it("does not change the real settings", () => {
        const before = structuredClone(BATTLE_SETTINGS);
        settingsForMode(level);
        expect(BATTLE_SETTINGS).toEqual(before);
        expect(BATTLE_SETTINGS.rooms[0].difficulty).toBe("easy");
        expect(BATTLE_SETTINGS.rooms[0].special.questionDifficulty).toBe("medium");
      });
    });
  }
});

describe("whole runs in a single-level mode", () => {
  /** Plays many seeded runs and returns every level asked, whether a special was asked, and the deepest room reached. */
  function playRuns(level: Difficulty, counts: Record<Difficulty, number>) {
    const questions = poolWith(counts);
    const settings = settingsForMode(level);
    const asked: Difficulty[] = [];
    let specialsAsked = 0;
    let deepestRoom = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const random = seededRandom(seed);
      const answersRandom = seededRandom(seed + 1000);
      const options = { random, settings };
      let state = startRun(questions, options);
      while (state.status === "playing" || state.status === "room-cleared") {
        if (state.status === "room-cleared") {
          state = nextRoom(state, questions, options);
          continue;
        }
        const { question, special } = state.asking!;
        asked.push(question.difficulty);
        if (special) specialsAsked += 1;
        deepestRoom = Math.max(deepestRoom, state.roomIndex);
        const choice =
          answersRandom() < 0.85 ? question.correctIndex : (question.correctIndex + 1) % 4;
        state = answer(state, questions, choice, options);
      }
    }
    return { asked, specialsAsked, deepestRoom };
  }

  it("easy mode only ever asks easy questions, specials and the boss included", () => {
    const { asked, specialsAsked, deepestRoom } = playRuns("easy", { easy: 40, medium: 10, hard: 20 });
    expect(asked.length).toBeGreaterThan(0);
    expect(specialsAsked).toBeGreaterThan(0);
    expect(deepestRoom).toBe(BATTLE_SETTINGS.rooms.length - 1);
    expect(new Set(asked)).toEqual(new Set(["easy"]));
  });

  it("hard mode only ever asks hard questions, specials and the boss included", () => {
    const { asked, specialsAsked, deepestRoom } = playRuns("hard", { easy: 10, medium: 10, hard: 40 });
    expect(asked.length).toBeGreaterThan(0);
    expect(specialsAsked).toBeGreaterThan(0);
    expect(deepestRoom).toBe(BATTLE_SETTINGS.rooms.length - 1);
    expect(new Set(asked)).toEqual(new Set(["hard"]));
  });
});
