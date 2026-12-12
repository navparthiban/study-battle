# Enemy special attacks: design

Date: 2026-11-08. Status: written down for Navin to read; nothing built yet. Branch: `special-attacks`.

## Why

Navin was testing against the Dungeon Witch. He picked answers by guessing, trying to get them wrong, and still occasionally got one right, and he still barely lost. His own diagnosis: the damage he deals felt like more than what the Witch did to him, because his hits (25 to 35) outweigh theirs (12 to 18). In his words, "even though the witch was a boss, it sure didn't feel like a boss." The balance table in `PLAN.md` agrees: 75% accuracy always wins and 60% still wins 88% of runs.

He wants the game to feel a bit harder, and he wants each monster to have its own unique special attack, so the danger has a personality and the boss feels like a boss.

## Goals

- A boss and its minions that feel dangerous, without making a run unwinnable.
- Each of the four enemies has one special attack of its own, with its own cutscene.
- Specials stay a study mechanic: on the enemy's turn, knowing the answer must still matter.
- The numbers that decide all of this live in `src/lib/battle/settings.ts`, like every other balance number, so they can be tuned after playtesting.

## Non-goals and anti-goals

- No warning before a special (a surprise is the point, see below).
- No damage over time, poison counters or status tags in this version (a future idea, see below).
- No specials for the player.
- Not choosing the difficulty of the questions. That is the next design talk (PLAN.md, Next, item 2); it touches the same numbers, so it should be built after this and checked against the new balance.
- Anti-goal: a few wrong answers in a row must still not end a run on their own. The existing design rule stays: the enemy's normal hits are 12 to 18, and specials are capped and never come twice in a row.

## What Navin decided

- **Surprise.** The enemy's turn looks the same as always (same banner, same kind of question). The player finds out only when the attack plays.
- **Dodgeable.** A right answer on a special turn dodges it, with a dodge cutscene. A wrong answer takes a big hit. Reason: the enemy's turn is where knowing the answer pays off, and a surprise that cannot be dodged is just unfair.
- **A hard question on a special turn.** Big hits come with the tough questions, which makes studying the way to survive them.
- **Semi-random, rising by room.** Slime lowest, then Zombie, then Skeleton, and the Witch has the highest chance because she is the boss.
- **The four specials:**
  - **Slime:** when it is low on health it rushes you and explodes, trying to take you down with it. Triggered by low health, not by chance.
  - **Zombie:** a ground slam. It leaps high, crashes down, and a ring of dust rolls along the floor. A dodge is the knight hopping over the ring. Chosen from four mockups (ground slam, grab and chomp, toxic spit, furious charge). Navin: "I really like the ground slam."
  - **Skeleton:** three arrows fired at once, with green poison dripping from the tips. The poison is how they look only (see Future ideas).
  - **Witch:** she raises her staff and undead crawl out of the knight's platform and grab or bite at him. A dodge is the knight hopping away while the hands grab empty platform. Chosen over a big purple orb: more distinct from the other attacks, and it fits the Dungeon Witch.
- **Deferred:** real poison damage over time. Navin: "we could include extra damage over time, but just keep it not too much... if it's a lot of work you can add it as something we can work on in the future."

## Claude's calls (Navin has not confirmed these; he said the odds were up to Claude)

- **Odds**, as starting numbers to be tuned by the simulation: Zombie 20% on each enemy turn, at most 1 per fight; Skeleton 30%, at most 2; Witch 40%, at most 3. Never on a fight's first enemy turn and never two in a row.
- **Slime trigger:** once its health is at or below a third (20 of 60, when the bar turns red), its next enemy turn is the explosion, once.
- **Slime explosion outcome:** the Slime dies either way. If you dodge, it bursts harmlessly and the room is cleared. If you are hurt, you take the damage and the room is cleared, unless the hit takes you to 0 HP, which counts as a defeat.
- **Damage:** about double a normal hit. Starting guess: specials roll 25 to 35, the Slime explosion 20 to 30.
- **Question level on a special turn:** hard for the Zombie, Skeleton and Witch. Medium for the Slime, because a hard question in room 1 would break the easy-first ramp. If the hard pool runs out, the existing fallbacks (missed questions, then repeats) apply.
- **Cutscene length:** a special may run up to 1.6 s. A normal answer stays under 0.8 s; the Slime's engulf already has a tested 1.0 s exception.
- **Result text** names the attack, for example "The Zombie slams the ground! You take 30 damage." On a dodge it says the attack missed.
- **Poison look:** green dripping tips on the arrows only. No poison tag on the HP box.
- **Development switch:** like `?room=2`, a development-only `?special=always` makes every enemy turn a special so each one can be seen without waiting for luck. It is ignored in production builds.

## How it fits the existing code

Read from the repo on 2026-11-08.

- **Rules (`src/lib/battle/engine.ts`, `settings.ts`).** `askNext` picks the question when a turn starts and `answer` applies the result. A special must be decided when the enemy's turn is asked, because it changes which question is picked (hard or medium). So the run state gains a count of specials this room and whether the last enemy turn was one; the question being asked carries a `special` flag; `answer` rolls the special damage range; the answer result records the special so the cutscene and the text can use it. Each room's settings gain its special odds, cap, damage and question level. The Slime's low-health rule lives in the same place. The engine's `random` option keeps every rule testable with fixed numbers.
- **Cutscenes (`sequences.ts`, `BattleStage.tsx`, `globals.css`).** `cutsceneFor(outcome, enemy, finish)` gains a `special` flag. Each enemy gets its own timeline and CSS-drawn effects (dust ring, three arrows, rising undead, explosion), built in the same stepped, sprite-like way as the existing cutscenes. Specials are skipped like any cutscene when Battle effects is Off or the device asks for reduced motion.
- **Text (`describe.ts`).** Result lines for specials.
- **Balance (`balance.test.ts`, run with `BALANCE_TABLE=1`).** The simulation must model specials and be rerun, and `PLAN.md` gets a second balance table next to the baseline.
- **Witch art.** There is no sprite of undead hands. The first attempt reuses the Zombie or Skeleton sprite rising out of the platform (clipped as it emerges); simple drawn pixel hands are the fallback. If neither works, the fallback design is the big purple orb.

## Build steps

Each step is small and is tried by Navin before the next one starts.

1. Rules in the engine, tests first: odds, caps, no first-turn or back-to-back specials, the Slime trigger, hard or medium question, special damage. Nothing visible yet.
2. Extend and rerun the balance simulation, show Navin the table, tune the numbers together.
3. The Zombie's ground slam cutscene, with the development switch. The first thing he will see.
4. The Skeleton's three poison-tipped arrows.
5. The Slime's charge and explosion.
6. The Witch's summon (the most work).
7. Result text, a phone-width check, then merge and deploy only when Navin says go.

## Future ideas (not part of this design)

- **Poison damage over time on the Skeleton's arrows.** Mild, for example a few HP for a couple of turns after a hit. Needs a status display, rules for stacking and ending, and a rebalance. Open question Navin has not answered: should leftover poison wear off when room 3 is cleared, or carry into the Witch's room.
- **A hard-question pool check.** Specials draw hard questions; if playtesting shows hard questions running out or repeating too soon in the Zombie room, revisit.

## What is left to the builder

The exact timings and shapes of each cutscene, the CSS for the effects, the test cases, and the file layout inside the existing folders, as long as the rules above hold. The odds, damage and thresholds are starting values meant to change after the simulation and playtesting.
