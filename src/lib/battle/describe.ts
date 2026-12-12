import type { AnswerResult, QuestionReason, Turn } from "./engine";
import type { EnemyId } from "./sprites";

/** The line above the question that says whose turn it is. */
export function turnBanner(turn: Turn, enemyName: string) {
  return turn === "attack"
    ? "Your turn: answer to attack"
    : `The ${enemyName} attacks! Answer to dodge.`;
}

/** What each enemy's special attack does, and how you dodge it. */
const SPECIAL_WORDING: Record<EnemyId, { does: string; dodged: string }> = {
  slime: { does: "explodes", dodged: "you dodge the blast!" },
  zombie: { does: "slams the ground", dodged: "you dodge it!" },
  skeleton: { does: "fires three poisoned arrows", dodged: "you dodge them!" },
  witch: { does: "summons the dead", dodged: "you dodge their grasp!" },
};

/** What your answer did, in a sentence. A special attack is named by what the enemy does. */
export function describeResult(result: AnswerResult, enemyName: string, enemy: EnemyId) {
  const special = SPECIAL_WORDING[enemy];
  switch (result.outcome) {
    case "hit":
      return `Your strike hits for ${result.damage}!`;
    case "miss":
      return `Missed! The ${enemyName} dodged.`;
    case "dodge":
      return result.special
        ? `The ${enemyName} ${special.does}, but ${special.dodged}`
        : "You dodged the attack!";
    case "hurt":
      return result.special
        ? `The ${enemyName} ${special.does}! You take ${result.damage} damage.`
        : `Ouch! The ${enemyName} hits you for ${result.damage}.`;
  }
}

/**
 * What the poison did this turn, in a sentence, or null when it played no part. `stillPoisoned`
 * says whether you are still poisoned after the turn, and `knockedOut` whether the turn left you
 * at 0 health, so a last tick says it wears off only when you survive it.
 */
export function describePoison(
  result: AnswerResult,
  { stillPoisoned, knockedOut }: { stillPoisoned: boolean; knockedOut: boolean },
) {
  const sentences: string[] = [];
  if (result.poisonDamage > 0) {
    sentences.push(
      !stillPoisoned && !knockedOut
        ? `The poison hurts you for ${result.poisonDamage}, then wears off.`
        : `The poison hurts you for ${result.poisonDamage}.`,
    );
  }
  if (result.poisoned) {
    sentences.push(result.poisonDamage > 0 ? "You are poisoned again!" : "You are poisoned!");
  }
  return sentences.length > 0 ? sentences.join(" ") : null;
}

/** Shown while Continue waits for the poison tick, so the wait does not look like a freeze. */
export const POISON_WAITING = "The poison is about to hurt you…";

/**
 * The poison line under the result: the waiting message while the tick is `pending`, then what
 * the poison did (see `describePoison`), or null when it played no part.
 */
export function poisonStatusLine(
  result: AnswerResult,
  { pending, ...afterTick }: { pending: boolean; stillPoisoned: boolean; knockedOut: boolean },
) {
  return pending ? POISON_WAITING : describePoison(result, afterTick);
}

/** A short tag for a question that has been asked before, or null for a fresh one. */
export function reasonLabel(reason: QuestionReason) {
  switch (reason) {
    case "fresh":
      return null;
    case "missed-earlier":
      return "You missed this earlier";
    case "repeat-room":
    case "repeat-any":
      return "Repeat question";
  }
}

/** How full a health bar is, from 0 to 100. */
export function healthPercent(hp: number, maxHp: number) {
  if (maxHp <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100)));
}

/** The colour of a health bar: green above half, yellow above a fifth, red from there down. */
export function hpBarColor(percent: number): "green" | "yellow" | "red" {
  if (percent > 50) return "green";
  if (percent > 20) return "yellow";
  return "red";
}
