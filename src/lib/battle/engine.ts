import { shuffleChoices } from "@/lib/questions/questions";
import type { StoredQuestion } from "@/lib/questions/sets";
import type { Difficulty } from "@/lib/questions/questions";
import { BATTLE_SETTINGS, type BattleSettings, type PoisonSettings, type Range } from "./settings";

/** Whose move it is: you answer to attack, or you answer to dodge. */
export type Turn = "attack" | "defend";

/** What your answer did: your hit landed or missed, or you dodged or got hurt. */
export type Outcome = "hit" | "miss" | "dodge" | "hurt";

/** Why a question was chosen, so the screen can tell the player ("You missed this earlier"). */
export type QuestionReason = "fresh" | "missed-earlier" | "repeat-room" | "repeat-any";

export type RunStatus = "playing" | "room-cleared" | "won" | "lost";

export type AskedQuestion = {
  question: StoredQuestion;
  reason: QuestionReason;
  /** True when this is the question on an enemy's special-attack turn. */
  special: boolean;
};

export type AnswerResult = {
  outcome: Outcome;
  /** HP taken off the enemy (a hit) or off you (hurt). Zero otherwise. */
  damage: number;
  /** True when the enemy's turn was a special attack (so a hurt is a big hit). */
  special: boolean;
  /** HP the poison took off you after this enemy turn. Zero when you were not poisoned. */
  poisonDamage: number;
  /** True when this answer is what poisoned you (the arrow hurt you and you are still standing). */
  poisoned: boolean;
  chosenIndex: number;
  /** The question that was answered, with the answer order it was shown in. */
  question: StoredQuestion;
};

/** Poison still working on you: enemy turns left, and what each one takes off. */
export type ActivePoison = {
  turnsLeft: number;
  damage: PoisonSettings["damage"];
};

export type BattleState = {
  roomIndex: number;
  turn: Turn;
  playerHp: number;
  enemyHp: number;
  status: RunStatus;
  /** The question being asked now. Null once the room or the run is over. */
  asking: AskedQuestion | null;
  lastResult: AnswerResult | null;
  /** Ids asked so far this run, in order. A repeated question appears again. */
  askedIds: string[];
  /** Ids asked in the current room, in order. */
  roomAskedIds: string[];
  /** Ids answered wrongly at any point this run. */
  missedIds: string[];
  /** Enemy turns asked so far in the current room. */
  enemyTurnsThisRoom: number;
  /** Special attacks used so far in the current room. */
  specialsThisRoom: number;
  /** Whether the latest enemy turn was a special, so two never come in a row. */
  lastEnemyTurnWasSpecial: boolean;
  /** Poison on you, or null. It carries from room to room until it runs out. */
  poison: ActivePoison | null;
};

export type EngineOptions = {
  /** Returns a number from 0 up to (not including) 1. Tests pass a fixed one. */
  random?: () => number;
  settings?: BattleSettings;
};

function rollDamage({ min, max }: Range, random: () => number) {
  return min + Math.floor(random() * (max - min + 1));
}

function pickOne<T>(items: T[], random: () => number) {
  return items[Math.floor(random() * items.length)];
}

/**
 * Chooses the next question. A regular room asks, in order:
 *   1. a question not asked yet this run, of the room's difficulty
 *   2. a question you missed in an earlier room
 *   3. a question already asked in this room
 *   4. any question
 * The boss room asks the missed questions first, then fresh hard ones, then 3 and 4.
 * The question just asked is skipped unless it is the only one. Every question gets
 * its answers shuffled each time it is shown, so the right answer's position in the
 * saved set (or from an earlier showing) never helps.
 * On an enemy's special-attack turn, `specialDifficulty` says which level to ask first: a
 * question not asked yet at that level, before anything above (even in the boss room).
 * If there is none, the usual order applies.
 * Returns null only when there are no questions at all.
 */
export function pickQuestion(
  state: BattleState,
  questions: StoredQuestion[],
  { random = Math.random, settings = BATTLE_SETTINGS }: EngineOptions = {},
  specialDifficulty?: Difficulty,
): AskedQuestion | null {
  if (questions.length === 0) return null;

  const special = specialDifficulty !== undefined;
  if (special) {
    const freshAtSpecialLevel = questions.filter(
      (question) =>
        !state.askedIds.includes(question.id) && question.difficulty === specialDifficulty,
    );
    if (freshAtSpecialLevel.length > 0) {
      const chosen = pickOne(freshAtSpecialLevel, random);
      return { question: shuffleChoices(chosen, random), reason: "fresh", special };
    }
  }

  const room = settings.rooms[state.roomIndex];
  const isBoss = state.roomIndex === settings.rooms.length - 1;
  const lastId = state.askedIds.at(-1);
  const isNotLast = (question: StoredQuestion) =>
    question.id !== lastId || questions.length === 1;

  const fresh = questions.filter(
    (question) => !state.askedIds.includes(question.id) && question.difficulty === room.difficulty,
  );
  const missedBefore = questions.filter(
    (question) =>
      state.missedIds.includes(question.id) &&
      !state.roomAskedIds.includes(question.id) &&
      isNotLast(question),
  );
  const askedInRoom = questions.filter(
    (question) => state.roomAskedIds.includes(question.id) && isNotLast(question),
  );
  const anything = questions.filter(isNotLast);

  const steps: [StoredQuestion[], QuestionReason][] = isBoss
    ? [
        [missedBefore, "missed-earlier"],
        [fresh, "fresh"],
        [askedInRoom, "repeat-room"],
        [anything, "repeat-any"],
      ]
    : [
        [fresh, "fresh"],
        [missedBefore, "missed-earlier"],
        [askedInRoom, "repeat-room"],
        [anything, "repeat-any"],
      ];

  for (const [candidates, reason] of steps) {
    if (candidates.length === 0) continue;
    const chosen = pickOne(candidates, random);
    return { question: shuffleChoices(chosen, random), reason, special };
  }
  return null;
}

/**
 * Whether the enemy turn about to be asked is a special attack. Never when specials are off
 * (without even rolling the dice, so a seeded run plays out as it always did) or right after
 * another special. Then each enemy follows its own trigger. A chance-based special also never opens
 * a room's fight; the Slime's low-health one has no such rule, because it depends on health, not
 * dice (in the real game one hit never leaves the Slime low enough on its first turn anyway).
 */
function isSpecialTurn(state: BattleState, settings: BattleSettings, random: () => number) {
  if (!settings.specialsEnabled || state.lastEnemyTurnWasSpecial) return false;

  const { trigger } = settings.rooms[state.roomIndex].special;
  if (trigger.kind === "low-health") return state.enemyHp <= trigger.atOrBelow;
  if (state.enemyTurnsThisRoom === 0) return false;
  return state.specialsThisRoom < trigger.maxPerRoom && random() < trigger.chance;
}

/** Asks the next question, records that it was asked, and counts an enemy turn. */
function askNext(state: BattleState, questions: StoredQuestion[], options: EngineOptions) {
  const random = options.random ?? Math.random;
  const settings = options.settings ?? BATTLE_SETTINGS;

  const isEnemyTurn = state.turn === "defend";
  const special = isEnemyTurn && isSpecialTurn(state, settings, random);
  const specialDifficulty = special
    ? settings.rooms[state.roomIndex].special.questionDifficulty
    : undefined;
  const counted: BattleState = isEnemyTurn
    ? {
        ...state,
        enemyTurnsThisRoom: state.enemyTurnsThisRoom + 1,
        specialsThisRoom: state.specialsThisRoom + (special ? 1 : 0),
        lastEnemyTurnWasSpecial: special,
      }
    : state;

  const asking = pickQuestion(counted, questions, options, specialDifficulty);
  if (!asking) return { ...counted, asking: null };
  return {
    ...counted,
    asking,
    askedIds: [...counted.askedIds, asking.question.id],
    roomAskedIds: [...counted.roomAskedIds, asking.question.id],
  };
}

/**
 * Starts a fresh run, in the first room unless `roomIndex` says otherwise (a developer's way
 * to reach a later enemy, see `startRoom.ts`). Replaying a dungeon calls this again with the
 * same questions.
 */
export function startRun(
  questions: StoredQuestion[],
  options: EngineOptions = {},
  roomIndex = 0,
): BattleState {
  const settings = options.settings ?? BATTLE_SETTINGS;
  return askNext(
    {
      roomIndex,
      turn: "attack",
      playerHp: settings.playerMaxHp,
      enemyHp: settings.rooms[roomIndex].enemyHp,
      status: "playing",
      asking: null,
      lastResult: null,
      askedIds: [],
      roomAskedIds: [],
      missedIds: [],
      enemyTurnsThisRoom: 0,
      specialsThisRoom: 0,
      lastEnemyTurnWasSpecial: false,
      poison: null,
    },
    questions,
    options,
  );
}

/**
 * Applies your answer to the question being asked. Right on your turn hits the
 * enemy; wrong misses. Right on the enemy's turn dodges; wrong gets you hurt.
 * Clearing a room needs a call to `nextRoom`; clearing the last room wins the run.
 */
export function answer(
  state: BattleState,
  questions: StoredQuestion[],
  chosenIndex: number,
  options: EngineOptions = {},
): BattleState {
  if (state.status !== "playing" || !state.asking) return state;

  const random = options.random ?? Math.random;
  const settings = options.settings ?? BATTLE_SETTINGS;
  const { question, special } = state.asking;
  const room = settings.rooms[state.roomIndex];
  const isCorrect = chosenIndex === question.correctIndex;
  const missedIds =
    isCorrect || state.missedIds.includes(question.id)
      ? state.missedIds
      : [...state.missedIds, question.id];

  let outcome: Outcome;
  let damage = 0;
  let { playerHp, enemyHp } = state;
  let poison = state.poison;
  let poisonDamage = 0;
  let poisoned = false;

  if (state.turn === "attack") {
    outcome = isCorrect ? "hit" : "miss";
    if (isCorrect) {
      // A strike can only take the health the enemy has left, so a knockout reports what it lost.
      damage = Math.min(enemyHp, rollDamage(settings.playerDamage, random));
      enemyHp = Math.max(0, enemyHp - damage);
    }
  } else {
    outcome = isCorrect ? "dodge" : "hurt";
    if (!isCorrect) {
      // The hit can only take the health you have left, so a killing blow reports what you
      // actually lost, as the poison tick does.
      damage = Math.min(playerHp, rollDamage(special ? room.special.damage : settings.enemyDamage, random));
      playerHp = Math.max(0, playerHp - damage);
    }
    // Poison from an earlier special hurts after each enemy turn, dodged or not, unless the hit
    // itself already knocked you out. It can only take the health you have left, so a killing
    // tick reports what you actually lost.
    if (poison && playerHp > 0) {
      poisonDamage = Math.min(playerHp, rollDamage(poison.damage, random));
      playerHp = Math.max(0, playerHp - poisonDamage);
      poison = poison.turnsLeft > 1 ? { ...poison, turnsLeft: poison.turnsLeft - 1 } : null;
    }
    // A special that hurts you poisons you; a second one while poisoned starts the count over.
    if (!isCorrect && special && room.special.poison && playerHp > 0) {
      poison = { turnsLeft: room.special.poison.turns, damage: room.special.poison.damage };
      poisoned = true;
    }
    // The Slime's explosion takes the Slime with it, whether you dodged or not.
    if (special && room.special.trigger.kind === "low-health") enemyHp = 0;
  }

  const decided: BattleState = {
    ...state,
    playerHp,
    enemyHp,
    missedIds,
    poison,
    lastResult: { outcome, damage, special, poisonDamage, poisoned, chosenIndex, question },
  };

  // Checked before the enemy: an explosion that takes you to 0 HP is a defeat, not a cleared room.
  if (playerHp === 0) return { ...decided, asking: null, status: "lost" };
  if (enemyHp === 0) {
    const isLastRoom = state.roomIndex === settings.rooms.length - 1;
    return { ...decided, asking: null, status: isLastRoom ? "won" : "room-cleared" };
  }

  return askNext({ ...decided, turn: state.turn === "attack" ? "defend" : "attack" }, questions, options);
}

/** Moves on after a cleared room: next enemy, a small heal, and the first question. */
export function nextRoom(
  state: BattleState,
  questions: StoredQuestion[],
  options: EngineOptions = {},
): BattleState {
  if (state.status !== "room-cleared") return state;
  const settings = options.settings ?? BATTLE_SETTINGS;
  const roomIndex = state.roomIndex + 1;
  return askNext(
    {
      ...state,
      roomIndex,
      turn: "attack",
      playerHp: Math.min(settings.playerMaxHp, state.playerHp + settings.healBetweenRooms),
      enemyHp: settings.rooms[roomIndex].enemyHp,
      status: "playing",
      asking: null,
      lastResult: null,
      roomAskedIds: [],
      enemyTurnsThisRoom: 0,
      specialsThisRoom: 0,
      lastEnemyTurnWasSpecial: false,
    },
    questions,
    options,
  );
}
