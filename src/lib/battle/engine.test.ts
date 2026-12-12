import { describe, expect, it } from "vitest";
import type { Difficulty } from "@/lib/questions/questions";
import { withIds, type StoredQuestion } from "@/lib/questions/sets";
import {
  answer,
  nextRoom,
  pickQuestion,
  startRun,
  type BattleState,
} from "./engine";
import { BATTLE_SETTINGS } from "./settings";

/** Always rolls the lowest numbers, or the highest, so damage is exact. */
const lowest = () => 0;
const highest = () => 0.999999;

function makeSet(counts: Partial<Record<Difficulty, number>>): StoredQuestion[] {
  const questions = (["easy", "medium", "hard"] as const).flatMap((difficulty) =>
    Array.from({ length: counts[difficulty] ?? 0 }, (_, index) => ({
      question: `${difficulty} question ${index}?`,
      choices: ["Right", "Wrong A", "Wrong B", "Wrong C"],
      correctIndex: 0,
      explanation: "Because the notes say so.",
      topic: "Topic",
      difficulty,
    })),
  );
  return withIds(questions);
}

const fullSet = makeSet({ easy: 6, medium: 6, hard: 12 });

function rightAnswer(state: BattleState) {
  return state.asking!.question.correctIndex;
}

function wrongAnswer(state: BattleState) {
  return (state.asking!.question.correctIndex + 1) % 4;
}

/** Answers wrongly `count` times in a row. */
function answerWrongly(state: BattleState, count: number, questions = fullSet) {
  let current = state;
  for (let i = 0; i < count && current.status === "playing"; i++) {
    current = answer(current, questions, wrongAnswer(current), { random: highest });
  }
  return current;
}

describe("startRun", () => {
  it("starts in room 1 with full HP, your attack turn, and a fresh easy question", () => {
    const state = startRun(fullSet);
    expect(state).toMatchObject({
      roomIndex: 0,
      turn: "attack",
      playerHp: BATTLE_SETTINGS.playerMaxHp,
      enemyHp: BATTLE_SETTINGS.rooms[0].enemyHp,
      status: "playing",
    });
    expect(state.asking?.reason).toBe("fresh");
    expect(state.asking?.question.difficulty).toBe("easy");
  });

  it("can be replayed from the same questions", () => {
    const lost = answerWrongly(startRun(fullSet), 40);
    expect(lost.status).toBe("lost");
    expect(startRun(fullSet).status).toBe("playing");
  });

  it("can start in a later room, with that room's enemy and difficulty", () => {
    const state = startRun(fullSet, {}, 2);
    expect(state).toMatchObject({
      roomIndex: 2,
      turn: "attack",
      playerHp: BATTLE_SETTINGS.playerMaxHp,
      enemyHp: BATTLE_SETTINGS.rooms[2].enemyHp,
      status: "playing",
    });
    expect(state.asking?.question.difficulty).toBe("hard");
  });
});

describe("your turn (answer to attack)", () => {
  it("a right answer hits the enemy for the lowest damage in the range", () => {
    const state = startRun(fullSet);
    const next = answer(state, fullSet, rightAnswer(state), { random: lowest });
    expect(next.lastResult).toMatchObject({
      outcome: "hit",
      damage: BATTLE_SETTINGS.playerDamage.min,
    });
    expect(next.enemyHp).toBe(state.enemyHp - BATTLE_SETTINGS.playerDamage.min);
    expect(next.turn).toBe("defend");
  });

  it("a hit can do the highest damage in the range", () => {
    const state = startRun(fullSet);
    const next = answer(state, fullSet, rightAnswer(state), { random: highest });
    expect(next.lastResult?.damage).toBe(BATTLE_SETTINGS.playerDamage.max);
  });

  it("a knockout strike reports only the health the enemy had left", () => {
    const healthLeft = BATTLE_SETTINGS.playerDamage.min - 1;
    const state = { ...startRun(fullSet), enemyHp: healthLeft };
    const next = answer(state, fullSet, rightAnswer(state), { random: highest });
    expect(next.lastResult).toMatchObject({ outcome: "hit", damage: healthLeft });
    expect(next.enemyHp).toBe(0);
  });

  it("a wrong answer misses and the enemy keeps its HP", () => {
    const state = startRun(fullSet);
    const next = answer(state, fullSet, wrongAnswer(state));
    expect(next.lastResult).toMatchObject({ outcome: "miss", damage: 0 });
    expect(next.enemyHp).toBe(state.enemyHp);
    expect(next.turn).toBe("defend");
  });
});

describe("the enemy's turn (answer to dodge)", () => {
  function atDefendTurn() {
    const state = startRun(fullSet);
    return answer(state, fullSet, wrongAnswer(state));
  }

  it("a right answer dodges and you keep your HP", () => {
    const state = atDefendTurn();
    const next = answer(state, fullSet, rightAnswer(state));
    expect(next.lastResult).toMatchObject({ outcome: "dodge", damage: 0 });
    expect(next.playerHp).toBe(state.playerHp);
    expect(next.turn).toBe("attack");
  });

  it("a wrong answer hurts you for damage within the range", () => {
    const state = atDefendTurn();
    const next = answer(state, fullSet, wrongAnswer(state), { random: lowest });
    expect(next.lastResult).toMatchObject({
      outcome: "hurt",
      damage: BATTLE_SETTINGS.enemyDamage.min,
    });
    expect(next.playerHp).toBe(state.playerHp - BATTLE_SETTINGS.enemyDamage.min);
  });

  it("a hit bigger than your health reports only the health you had left", () => {
    const healthLeft = BATTLE_SETTINGS.enemyDamage.min - 1;
    const state = { ...atDefendTurn(), playerHp: healthLeft };
    const next = answer(state, fullSet, wrongAnswer(state), { random: highest });
    expect(next.lastResult).toMatchObject({ outcome: "hurt", damage: healthLeft });
    expect(next.playerHp).toBe(0);
    expect(next.status).toBe("lost");
  });
});

describe("losing, and not losing too soon", () => {
  it("three wrong dodges in a row at the highest damage do not end a run", () => {
    // 6 wrong answers = 3 missed attacks and 3 failed dodges, at up to 18 damage each.
    const state = answerWrongly(startRun(fullSet), 6);
    expect(state.status).toBe("playing");
    expect(state.playerHp).toBe(BATTLE_SETTINGS.playerMaxHp - 3 * BATTLE_SETTINGS.enemyDamage.max);
  });

  it("the run is lost when your HP reaches zero", () => {
    const state = answerWrongly(startRun(fullSet), 12);
    expect(state.status).toBe("lost");
    expect(state.playerHp).toBe(0);
    expect(state.asking).toBeNull();
  });

  it("does nothing once the run is over", () => {
    const lost = answerWrongly(startRun(fullSet), 12);
    expect(answer(lost, fullSet, 0)).toBe(lost);
  });
});

describe("clearing rooms", () => {
  function clearFirstRoom() {
    let state = startRun(fullSet);
    state = answer(state, fullSet, rightAnswer(state), { random: highest }); // hit for 35
    state = answer(state, fullSet, wrongAnswer(state), { random: highest }); // hurt for 18
    state = answer(state, fullSet, rightAnswer(state), { random: highest }); // hit for 35
    return state;
  }

  it("defeating the enemy clears the room, with no dodge turn after the last hit", () => {
    const state = clearFirstRoom();
    expect(state.status).toBe("room-cleared");
    expect(state.enemyHp).toBe(0);
    expect(state.asking).toBeNull();
  });

  it("the next room has the next enemy, a medium question, and heals a little", () => {
    const cleared = clearFirstRoom();
    const settings = { ...BATTLE_SETTINGS, healBetweenRooms: 5 };
    const state = nextRoom(cleared, fullSet, { settings });
    expect(state.status).toBe("playing");
    expect(state.roomIndex).toBe(1);
    expect(state.enemyHp).toBe(BATTLE_SETTINGS.rooms[1].enemyHp);
    expect(state.playerHp).toBe(cleared.playerHp + 5);
    expect(state.asking?.question.difficulty).toBe("medium");
  });

  it("healing never goes above your maximum HP", () => {
    const state = nextRoom(clearFirstRoom(), fullSet);
    expect(state.playerHp).toBe(BATTLE_SETTINGS.playerMaxHp);
  });

  it("defeating the last enemy wins the run", () => {
    const settings = {
      ...BATTLE_SETTINGS,
      rooms: [{ ...BATTLE_SETTINGS.rooms[0], enemyName: "Rat", enemyHp: 30 }],
    };
    const state = startRun(fullSet, { settings });
    const won = answer(state, fullSet, rightAnswer(state), { settings, random: highest });
    expect(won.status).toBe("won");
  });
});

describe("picking questions", () => {
  function inRoom(roomIndex: number, extra: Partial<BattleState> = {}): BattleState {
    return { ...startRun(fullSet), roomIndex, asking: null, askedIds: [], roomAskedIds: [], ...extra };
  }

  it("never asks the same question twice in a row", () => {
    let state = startRun(fullSet);
    for (let i = 0; i < 30 && state.status === "playing"; i++) {
      const previous = state.asking!.question.id;
      state = answer(state, fullSet, rightAnswer(state), { random: lowest });
      if (state.asking) expect(state.asking.question.id).not.toBe(previous);
      if (state.status === "room-cleared") state = nextRoom(state, fullSet);
    }
  });

  it("a regular room prefers fresh questions over ones you missed", () => {
    const missedEasy = fullSet.find((question) => question.difficulty === "easy")!;
    const state = inRoom(1, { missedIds: [missedEasy.id], askedIds: [missedEasy.id] });
    expect(pickQuestion(state, fullSet)).toMatchObject({ reason: "fresh" });
  });

  it("the boss asks the questions you missed first", () => {
    const missed = [fullSet[0], fullSet[7]]; // an easy and a medium
    const state = inRoom(3, { missedIds: missed.map((question) => question.id) });
    const first = pickQuestion(state, fullSet)!;
    expect(first.reason).toBe("missed-earlier");
    expect(missed.map((question) => question.id)).toContain(first.question.id);
  });

  it("the boss moves on to fresh hard questions once the missed ones are asked", () => {
    const missed = fullSet[0];
    const state = inRoom(3, {
      missedIds: [missed.id],
      roomAskedIds: [missed.id],
      askedIds: [missed.id],
    });
    const next = pickQuestion(state, fullSet)!;
    expect(next.reason).toBe("fresh");
    expect(next.question.difficulty).toBe("hard");
  });

  it("a room that runs out of fresh questions reuses ones you missed earlier", () => {
    const easy = fullSet.filter((question) => question.difficulty === "easy");
    const missedElsewhere = fullSet.find((question) => question.difficulty === "hard")!;
    const state = inRoom(0, {
      askedIds: easy.map((question) => question.id),
      roomAskedIds: easy.map((question) => question.id),
      missedIds: [missedElsewhere.id],
    });
    expect(pickQuestion(state, fullSet)).toMatchObject({
      reason: "missed-earlier",
      question: { id: missedElsewhere.id },
    });
  });

  it("with nothing missed, a room that runs out repeats questions from that room", () => {
    const easy = fullSet.filter((question) => question.difficulty === "easy");
    const state = inRoom(0, {
      askedIds: easy.map((question) => question.id),
      roomAskedIds: easy.map((question) => question.id),
    });
    const next = pickQuestion(state, fullSet)!;
    expect(next.reason).toBe("repeat-room");
    expect(easy.map((question) => question.id)).toContain(next.question.id);
  });

  it("a set with no hard questions still gives the boss something to ask", () => {
    const noHard = makeSet({ easy: 6, medium: 6 });
    const state = { ...startRun(noHard), roomIndex: 3, asking: null, askedIds: [], roomAskedIds: [] };
    expect(pickQuestion(state, noHard)).toMatchObject({ reason: "repeat-any" });
  });

  it("reshuffles the answers of a reused question and keeps the right one marked", () => {
    const easy = fullSet.filter((question) => question.difficulty === "easy");
    const state = inRoom(0, {
      askedIds: easy.map((question) => question.id),
      roomAskedIds: easy.map((question) => question.id),
    });
    // 0.1 then 0.1 ... moves the choices around deterministically.
    const next = pickQuestion(state, fullSet, { random: () => 0.1 })!;
    expect([...next.question.choices].sort()).toEqual(["Right", "Wrong A", "Wrong B", "Wrong C"]);
    expect(next.question.choices[next.question.correctIndex]).toBe("Right");
  });

  it("shuffles the answers of a fresh question too, and keeps the right one marked", () => {
    const state = startRun(fullSet);
    const order = (random: () => number) => {
      const { question } = pickQuestion(state, fullSet, { random })!;
      expect(question.choices[question.correctIndex]).toBe("Right");
      return question.choices;
    };
    // Two different random sources must be able to give different orders, so the
    // saved order does not decide where the right answer appears.
    const orders = new Set([0.05, 0.4, 0.7, 0.99].map((value) => order(() => value).join("|")));
    expect(orders.size).toBeGreaterThan(1);
  });

  it("keeps going with a single question, and gives nothing for an empty set", () => {
    const single = makeSet({ easy: 1 });
    const state = startRun(single);
    expect(pickQuestion(state, single)).not.toBeNull();
    expect(pickQuestion(state, [])).toBeNull();
  });

  it("remembers a missed question once even if you miss it again", () => {
    const single = makeSet({ easy: 1 });
    const state = answerWrongly(startRun(single), 4, single);
    expect(state.missedIds).toEqual([single[0].id]);
  });
});

describe("special attacks", () => {
  const withSpecials = { ...BATTLE_SETTINGS, specialsEnabled: true };
  const SLIME_ROOM = 0;
  const ZOMBIE_ROOM = 1;
  const SKELETON_ROOM = 2;
  const WITCH_ROOM = 3;

  function play(state: BattleState, kind: "right" | "wrong", random = lowest, questions = fullSet) {
    const chosen = kind === "right" ? rightAnswer(state) : wrongAnswer(state);
    return answer(state, questions, chosen, { random, settings: withSpecials });
  }

  /** Zombie room: hit, dodge, hit. The Zombie is at 30 HP and its second enemy turn is asked. */
  function toZombieSecondEnemyTurn(random = lowest, questions = fullSet) {
    let state = startRun(questions, { random, settings: withSpecials }, ZOMBIE_ROOM);
    state = play(state, "right", random, questions); // hit for 25, Zombie at 55 HP
    state = play(state, "right", random, questions); // dodge the enemy's first turn
    return play(state, "right", random, questions); // hit for 25, Zombie at 30 HP
  }

  /** Slime room: hit, dodge, hit. The Slime is at 10 HP and its second enemy turn is asked. */
  function toSlimeAtTenHp() {
    let state = startRun(fullSet, { random: lowest, settings: withSpecials }, SLIME_ROOM);
    state = play(state, "right"); // Slime at 35 HP
    state = play(state, "right"); // dodge
    return play(state, "right"); // Slime at 10 HP
  }

  it("never happens when specials are switched off", () => {
    const specialsOff = { ...BATTLE_SETTINGS, specialsEnabled: false };
    for (const roomIndex of [SLIME_ROOM, ZOMBIE_ROOM, SKELETON_ROOM, WITCH_ROOM]) {
      let state = startRun(fullSet, { random: lowest, settings: specialsOff }, roomIndex);
      for (let step = 0; step < 12 && state.status === "playing"; step++) {
        expect(state.asking?.special).toBe(false);
        // Miss on your turn and dodge on theirs: a long fight where the dice get many chances.
        const chosen = state.turn === "attack" ? wrongAnswer(state) : rightAnswer(state);
        state = answer(state, fullSet, chosen, { random: lowest, settings: specialsOff });
        expect(state.lastResult?.special).toBe(false);
      }
    }
  });

  it("never on the first enemy turn of a room, even when the dice say yes", () => {
    const state = play(startRun(fullSet, { random: lowest, settings: withSpecials }, ZOMBIE_ROOM), "right");
    expect(state.turn).toBe("defend");
    expect(state.asking?.special).toBe(false);
  });

  it("cannot change the real Slime fight: one hit never leaves it low enough to explode", () => {
    const slime = BATTLE_SETTINGS.rooms[0];
    if (slime.special.trigger.kind !== "low-health") throw new Error("The first room is the Slime's");
    expect(slime.enemyHp - BATTLE_SETTINGS.playerDamage.max).toBeGreaterThan(slime.special.trigger.atOrBelow);
  });

  it("happens when the roll is under the chance, and not when it equals the chance", () => {
    const { trigger } = BATTLE_SETTINGS.rooms[ZOMBIE_ROOM].special;
    if (trigger.kind !== "chance") throw new Error("The Zombie's special should be chance-based");
    expect(toZombieSecondEnemyTurn(() => trigger.chance - 0.01).asking?.special).toBe(true);
    expect(toZombieSecondEnemyTurn(() => trigger.chance).asking?.special).toBe(false);
  });

  it("never comes twice in a row", () => {
    let state = startRun(fullSet, { random: lowest, settings: withSpecials }, SKELETON_ROOM);
    state = play(state, "right"); // hit, Skeleton at 75 HP
    state = play(state, "right"); // dodge the first enemy turn
    state = play(state, "right"); // hit, Skeleton at 50 HP
    expect(state.asking?.special).toBe(true); // the second enemy turn
    state = play(state, "right"); // dodge it
    state = play(state, "right"); // hit, Skeleton at 25 HP
    expect(state.turn).toBe("defend");
    expect(state.asking?.special).toBe(false); // the dice say yes, the rule says no
  });

  it("stops at the room's cap", () => {
    const { trigger } = BATTLE_SETTINGS.rooms[ZOMBIE_ROOM].special;
    if (trigger.kind !== "chance") throw new Error("The Zombie's special should be chance-based");

    // A fight is too short to reach a high cap by playing, so set up a fight that is one special
    // short of the cap, then one that is at it. Hit, dodge, then hit again to reach the next enemy turn.
    function nextEnemyTurnAfterSpecials(specialsSoFar: number) {
      let state = startRun(fullSet, { random: lowest, settings: withSpecials }, ZOMBIE_ROOM);
      state = play(state, "right"); // hit
      state = play(state, "right"); // dodge the first enemy turn
      state = { ...state, specialsThisRoom: specialsSoFar, lastEnemyTurnWasSpecial: false };
      return play(state, "right"); // hit, then the next enemy turn is asked
    }

    expect(nextEnemyTurnAfterSpecials(trigger.maxPerRoom - 1).asking?.special).toBe(true);
    expect(nextEnemyTurnAfterSpecials(trigger.maxPerRoom).asking?.special).toBe(false);
  });

  it("counts again from zero in the next room", () => {
    let state = toZombieSecondEnemyTurn();
    state = play(state, "right"); // dodge the special
    state = play(state, "right"); // hit, Zombie at 5 HP
    state = play(state, "right"); // dodge
    state = play(state, "right"); // hit, room cleared
    expect(state.status).toBe("room-cleared");
    const next = nextRoom(state, fullSet, { random: lowest, settings: withSpecials });
    expect(next).toMatchObject({
      enemyTurnsThisRoom: 0,
      specialsThisRoom: 0,
      lastEnemyTurnWasSpecial: false,
    });
    expect(play(next, "right").asking?.special).toBe(false); // a first enemy turn again
  });

  it("asks a hard question on the Zombie's special, while its other turns stay medium", () => {
    const special = toZombieSecondEnemyTurn();
    expect(special.asking?.special).toBe(true);
    expect(special.asking?.question.difficulty).toBe("hard");

    const normal = play(startRun(fullSet, { random: lowest, settings: withSpecials }, ZOMBIE_ROOM), "right");
    expect(normal.asking?.special).toBe(false);
    expect(normal.asking?.question.difficulty).toBe("medium");
  });

  it("falls back to the room's usual order when no fresh question is left at its level", () => {
    const onlyMedium = makeSet({ medium: 3 });
    const special = toZombieSecondEnemyTurn(lowest, onlyMedium);
    expect(special.asking?.special).toBe(true);
    expect(special.asking?.reason).toBe("repeat-room");
  });

  it("a wrong answer takes the special's damage, and a right one dodges", () => {
    const { min, max } = BATTLE_SETTINGS.rooms[ZOMBIE_ROOM].special.damage;

    const low = play(toZombieSecondEnemyTurn(), "wrong", lowest);
    expect(low.lastResult).toMatchObject({ outcome: "hurt", damage: min, special: true });
    expect(low.playerHp).toBe(BATTLE_SETTINGS.playerMaxHp - min);

    // The dice at 0.999999 would also say "yes" to a special, so reach the turn with `lowest`.
    const high = play(toZombieSecondEnemyTurn(), "wrong", highest);
    expect(high.lastResult).toMatchObject({ outcome: "hurt", damage: max, special: true });

    const dodged = play(toZombieSecondEnemyTurn(), "right");
    expect(dodged.lastResult).toMatchObject({ outcome: "dodge", damage: 0, special: true });
    expect(dodged.playerHp).toBe(BATTLE_SETTINGS.playerMaxHp);
  });

  describe("the Slime's explosion", () => {
    it("does not happen while the Slime is above 20 HP", () => {
      let state = startRun(fullSet, { random: lowest, settings: withSpecials }, SLIME_ROOM);
      state = play(state, "right"); // Slime at 35 HP
      state = play(state, "right"); // dodge
      state = play(state, "wrong"); // miss, still 35 HP
      expect(state.turn).toBe("defend");
      expect(state.asking?.special).toBe(false);
    });

    it("is the next enemy turn once the Slime is at 20 HP or less, with a medium question", () => {
      const state = toSlimeAtTenHp();
      expect(state.turn).toBe("defend");
      expect(state.asking?.special).toBe(true);
      expect(state.asking?.question.difficulty).toBe("medium");
    });

    it("does not depend on the dice", () => {
      // The highest dice would fail any chance-based special; the low-health rule ignores them.
      const lowSlime = {
        ...startRun(fullSet, { random: lowest, settings: withSpecials }, SLIME_ROOM),
        enemyHp: 10,
        enemyTurnsThisRoom: 1,
      };
      const state = play(lowSlime, "wrong", highest); // a miss, so the Slime is still at 10 HP
      expect(state.turn).toBe("defend");
      expect(state.asking?.special).toBe(true);
    });

    it("dodging it clears the room and costs nothing", () => {
      const state = play(toSlimeAtTenHp(), "right");
      expect(state.lastResult).toMatchObject({ outcome: "dodge", damage: 0, special: true });
      expect(state.status).toBe("room-cleared");
      expect(state.enemyHp).toBe(0);
      expect(state.playerHp).toBe(BATTLE_SETTINGS.playerMaxHp);
    });

    it("being hurt by it clears the room too", () => {
      const { min } = BATTLE_SETTINGS.rooms[SLIME_ROOM].special.damage;
      const state = play(toSlimeAtTenHp(), "wrong", lowest);
      expect(state.lastResult).toMatchObject({ outcome: "hurt", damage: min, special: true });
      expect(state.status).toBe("room-cleared");
      expect(state.enemyHp).toBe(0);
      expect(state.playerHp).toBe(BATTLE_SETTINGS.playerMaxHp - min);
    });

    it("still loses the run if the blast takes you to 0 HP", () => {
      const weakened = { ...toSlimeAtTenHp(), playerHp: 15 };
      const state = play(weakened, "wrong", lowest);
      expect(state.status).toBe("lost");
      expect(state.playerHp).toBe(0);
    });
  });

  describe("the Skeleton's poison", () => {
    const poisonSettings = BATTLE_SETTINGS.rooms[SKELETON_ROOM].special.poison!;

    /** Skeleton room: hit, dodge, hit, then the arrow on its second enemy turn is asked. */
    function toSkeletonArrow() {
      let state = startRun(
        fullSet,
        { random: lowest, settings: withSpecials },
        SKELETON_ROOM,
      );
      state = play(state, "right"); // hit, Skeleton at 75 HP
      state = play(state, "right"); // dodge the first enemy turn
      state = play(state, "right"); // hit, Skeleton at 50 HP
      expect(state.asking?.special).toBe(true);
      return state;
    }

    /** Misses on your turn (the Skeleton stays alive) and dodges on the enemy's. */
    function missThenDodge(state: BattleState) {
      const missed = play(state, "wrong", highest);
      return play(missed, "right", highest);
    }

    it("poisons you when the arrow hurts, with the full count and no tick that turn", () => {
      const state = play(toSkeletonArrow(), "wrong");
      expect(state.lastResult).toMatchObject({
        outcome: "hurt",
        poisonDamage: 0,
      });
      expect(state.poison).toEqual({
        turnsLeft: poisonSettings.turns,
        damage: poisonSettings.damage,
      });
    });

    it("does not poison you when you dodge the arrow", () => {
      const state = play(toSkeletonArrow(), "right");
      expect(state.lastResult?.outcome).toBe("dodge");
      expect(state.poison).toBeNull();
    });

    it("takes poison damage after each of the next enemy turns, even when you dodge", () => {
      const poisoned = play(toSkeletonArrow(), "wrong");
      const hpAfterArrow = poisoned.playerHp;
      const afterOne = missThenDodge(poisoned);
      expect(afterOne.lastResult).toMatchObject({
        outcome: "dodge",
        poisonDamage: poisonSettings.damage.max,
      });
      expect(afterOne.playerHp).toBe(hpAfterArrow - poisonSettings.damage.max);
      expect(afterOne.poison?.turnsLeft).toBe(poisonSettings.turns - 1);
    });

    it("a killing tick reports only the health you had left", () => {
      const lowOnHealth = { ...play(toSkeletonArrow(), "wrong"), playerHp: 5 };
      const state = missThenDodge(lowOnHealth);
      expect(poisonSettings.damage.max).toBeGreaterThan(5); // the roll would be more than 5
      expect(state.lastResult?.poisonDamage).toBe(5);
      expect(state.playerHp).toBe(0);
    });

    it("wears off after its turns and then stops hurting", () => {
      let state = play(toSkeletonArrow(), "wrong");
      for (let turn = 0; turn < poisonSettings.turns; turn++)
        state = missThenDodge(state);
      expect(state.poison).toBeNull();
      const hpWhenOver = state.playerHp;
      state = missThenDodge(state);
      expect(state.lastResult?.poisonDamage).toBe(0);
      expect(state.playerHp).toBe(hpWhenOver);
    });

    it("a second arrow while poisoned starts the count over, not on top", () => {
      const nearlyOver = {
        ...toSkeletonArrow(),
        poison: { turnsLeft: 1, damage: poisonSettings.damage },
      };
      const state = play(nearlyOver, "wrong");
      expect(state.lastResult?.poisonDamage).toBeGreaterThan(0); // the old poison still hurt once
      expect(state.poison?.turnsLeft).toBe(poisonSettings.turns);
    });

    it("carries into the next room", () => {
      const cleared: BattleState = {
        ...play(toSkeletonArrow(), "wrong"),
        status: "room-cleared",
        asking: null,
      };
      const witchRoom = nextRoom(cleared, fullSet, {
        random: lowest,
        settings: withSpecials,
      });
      expect(witchRoom.roomIndex).toBe(WITCH_ROOM);
      expect(witchRoom.poison?.turnsLeft).toBe(poisonSettings.turns);
    });

    it("can take you to 0 HP, which loses the run", () => {
      const weak = {
        ...toSkeletonArrow(),
        poison: { turnsLeft: 2, damage: poisonSettings.damage },
      };
      const state = play({ ...weak, playerHp: 3 }, "right");
      expect(state.playerHp).toBe(0);
      expect(state.status).toBe("lost");
    });

    it("says on the result when this answer poisoned you, and only then", () => {
      expect(play(toSkeletonArrow(), "wrong").lastResult?.poisoned).toBe(true);
      expect(play(toSkeletonArrow(), "right").lastResult?.poisoned).toBe(false);
      const hurtByZombie = play(toZombieSecondEnemyTurn(lowest), "wrong");
      expect(hurtByZombie.lastResult?.poisoned).toBe(false);
    });

    it("does not tick when the arrow itself already knocked you out", () => {
      const doomed = {
        ...toSkeletonArrow(),
        playerHp: 5,
        poison: { turnsLeft: 2, damage: poisonSettings.damage },
      };
      const state = play(doomed, "wrong", highest);
      expect(state.status).toBe("lost");
      expect(state.playerHp).toBe(0);
      expect(state.lastResult?.poisonDamage).toBe(0);
      expect(state.lastResult?.poisoned).toBe(false);
    });

    it("never starts a new run poisoned, and other enemies never poison you", () => {
      expect(
        startRun(fullSet, { settings: withSpecials }, SKELETON_ROOM).poison,
      ).toBeNull();
      const hurtByZombie = play(toZombieSecondEnemyTurn(lowest), "wrong");
      expect(hurtByZombie.lastResult).toMatchObject({
        outcome: "hurt",
        special: true,
      });
      expect(hurtByZombie.poison).toBeNull();
    });
  });
});
