import { describe, expect, it } from "vitest";
import type { StoredQuestion } from "@/lib/questions/sets";
import {
  describePoison,
  describeResult,
  healthPercent,
  hpBarColor,
  POISON_WAITING,
  poisonStatusLine,
  reasonLabel,
  turnBanner,
} from "./describe";
import type { AnswerResult } from "./engine";
import type { EnemyId } from "./sprites";

const question: StoredQuestion = {
  id: "q1",
  question: "What does the mitochondria produce?",
  choices: ["ATP", "DNA", "Glucose", "Oxygen"],
  correctIndex: 0,
  explanation: "The notes say mitochondria make ATP.",
  topic: "Cell biology",
  difficulty: "easy",
};

function result(outcome: AnswerResult["outcome"], damage = 0): AnswerResult {
  return {
    outcome,
    damage,
    special: false,
    poisonDamage: 0,
    poisoned: false,
    chosenIndex: 0,
    question,
  };
}

function poisonResult(poisonDamage: number, poisoned: boolean): AnswerResult {
  return { ...result("dodge"), poisonDamage, poisoned };
}

describe("turnBanner", () => {
  it("tells you to answer to attack on your turn", () => {
    expect(turnBanner("attack", "Zombie")).toBe("Your turn: answer to attack");
  });

  it("names the enemy on its turn, in plain text with no warning symbol", () => {
    const banner = turnBanner("defend", "Zombie");
    expect(banner).toBe("The Zombie attacks! Answer to dodge.");
    expect(banner).not.toContain("⚠");
  });
});

describe("describeResult", () => {
  it.each([
    [result("hit", 31), "Your strike hits for 31!"],
    [result("miss"), "Missed! The Skeleton dodged."],
    [result("dodge"), "You dodged the attack!"],
    [result("hurt", 15), "Ouch! The Skeleton hits you for 15."],
  ])("describes %j", (outcome, sentence) => {
    expect(describeResult(outcome, "Skeleton", "skeleton")).toBe(sentence);
  });

  it.each<[EnemyId, string]>([
    ["slime", "The Goo explodes! You take 37 damage."],
    ["zombie", "The Goo slams the ground! You take 37 damage."],
    ["skeleton", "The Goo fires three poisoned arrows! You take 37 damage."],
    ["witch", "The Goo summons the dead! You take 37 damage."],
  ])("names the %s's special attack when it hurts you", (enemy, sentence) => {
    const special = { ...result("hurt", 37), special: true };
    expect(describeResult(special, "Goo", enemy)).toBe(sentence);
  });

  it.each<[EnemyId, string]>([
    ["slime", "The Goo explodes, but you dodge the blast!"],
    ["zombie", "The Goo slams the ground, but you dodge it!"],
    ["skeleton", "The Goo fires three poisoned arrows, but you dodge them!"],
    ["witch", "The Goo summons the dead, but you dodge their grasp!"],
  ])("names the %s's special attack when you dodge it", (enemy, sentence) => {
    const special = { ...result("dodge"), special: true };
    expect(describeResult(special, "Goo", enemy)).toBe(sentence);
  });
});

describe("describePoison", () => {
  it("says nothing when poison played no part", () => {
    expect(describePoison(result("hit", 30), { stillPoisoned: false, knockedOut: false })).toBeNull();
  });

  it("says you are poisoned when this answer poisoned you", () => {
    expect(describePoison(poisonResult(0, true), { stillPoisoned: true, knockedOut: false })).toBe(
      "You are poisoned!",
    );
  });

  it("says what a tick took while the poison goes on", () => {
    expect(describePoison(poisonResult(6, false), { stillPoisoned: true, knockedOut: false })).toBe(
      "The poison hurts you for 6.",
    );
  });

  it("says when the last tick makes the poison wear off", () => {
    expect(describePoison(poisonResult(7, false), { stillPoisoned: false, knockedOut: false })).toBe(
      "The poison hurts you for 7, then wears off.",
    );
  });

  it("does not say it wears off when the last tick knocks you out", () => {
    expect(describePoison(poisonResult(7, false), { stillPoisoned: false, knockedOut: true })).toBe(
      "The poison hurts you for 7.",
    );
  });

  it("tells both when an old poison ticks as a new one starts", () => {
    expect(describePoison(poisonResult(5, true), { stillPoisoned: true, knockedOut: false })).toBe(
      "The poison hurts you for 5. You are poisoned again!",
    );
  });
});

describe("poisonStatusLine", () => {
  const afterTick = { stillPoisoned: true, knockedOut: false };

  it("says the poison is coming while Continue waits for the tick", () => {
    expect(poisonStatusLine(poisonResult(6, false), { pending: true, ...afterTick })).toBe(
      POISON_WAITING,
    );
  });

  it("says what the tick took once it has landed", () => {
    expect(poisonStatusLine(poisonResult(6, false), { pending: false, ...afterTick })).toBe(
      "The poison hurts you for 6.",
    );
  });

  it("says nothing when poison played no part", () => {
    expect(
      poisonStatusLine(result("hit", 30), { pending: false, stillPoisoned: false, knockedOut: false }),
    ).toBeNull();
  });
});

describe("reasonLabel", () => {
  it("shows nothing for a fresh question", () => {
    expect(reasonLabel("fresh")).toBeNull();
  });

  it("says when you missed a question earlier, and when it is a repeat", () => {
    expect(reasonLabel("missed-earlier")).toBe("You missed this earlier");
    expect(reasonLabel("repeat-room")).toBe("Repeat question");
    expect(reasonLabel("repeat-any")).toBe("Repeat question");
  });
});

describe("healthPercent", () => {
  it("is a whole percent of the maximum", () => {
    expect(healthPercent(82, 100)).toBe(82);
    expect(healthPercent(1, 3)).toBe(33);
  });

  it("stays between 0 and 100", () => {
    expect(healthPercent(-5, 100)).toBe(0);
    expect(healthPercent(130, 100)).toBe(100);
    expect(healthPercent(10, 0)).toBe(0);
  });
});

describe("hpBarColor", () => {
  it.each([
    [100, "green"],
    [51, "green"],
    [50, "yellow"],
    [21, "yellow"],
    [20, "red"],
    [1, "red"],
    [0, "red"],
  ] as const)("a bar at %i%% is %s", (percent, color) => {
    expect(hpBarColor(percent)).toBe(color);
  });
});
