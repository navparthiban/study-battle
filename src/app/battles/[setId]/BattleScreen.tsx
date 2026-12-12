"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useBattleEffects } from "@/components/useBattleEffects";
import { usePrefersReducedMotion } from "@/components/usePrefersReducedMotion";
import { shouldPlayCutscene } from "@/lib/battle/effectsSetting";
import { describeResult, poisonStatusLine, reasonLabel, turnBanner } from "@/lib/battle/describe";
import { answer, nextRoom, startRun, type BattleState } from "@/lib/battle/engine";
import {
  answerStage,
  buildAnswerSnapshot,
  playerBarView,
  type AnswerSnapshot,
} from "@/lib/battle/playerBar";
import {
  cutsceneFor,
  finishAfter,
  finishToShow,
  HIT_DRAIN_MS,
  stillScene,
  type Cutscene,
} from "@/lib/battle/sequences";
import { settingsForMode } from "@/lib/battle/modeSettings";
import { BATTLE_SETTINGS } from "@/lib/battle/settings";
import { alwaysSpecialSettings } from "@/lib/battle/specialsSwitch";
import type { EnemyId } from "@/lib/battle/sprites";
import type { DungeonMode } from "@/lib/questions/modes";
import type { StoredQuestion } from "@/lib/questions/sets";
import { BattleStage } from "./BattleStage";
import { useCutscene } from "./useCutscene";

/** The latest answer, as the stage is showing it. */
type ShownAnswer = {
  /** You before the answer and right after its hit, so your bar can show the hit and then the poison. */
  snapshot: AnswerSnapshot;
  /** What the enemy's bar shows until the hit lands. */
  enemyHpBefore: number;
  /** The scene keeping time for the bars. Null once it is over or skipped. */
  scene: Cutscene | null;
  /** False for a still scene: its clock runs, but nothing moves and there is nothing to skip. */
  isAnimated: boolean;
};

const CHOICE_LETTERS = ["A", "B", "C", "D"];

/** The heading of a dialogue box. */
const DIALOGUE_HEADING = "text-2xl leading-snug";

function QuestionPanel({
  battle,
  enemyName,
  onChoose,
}: {
  battle: BattleState;
  enemyName: string;
  onChoose: (choiceIndex: number) => void;
}) {
  const asking = battle.asking!;
  const tag = reasonLabel(asking.reason);
  return (
    <section className="pixel-dialogue mt-6">
      <p className="text-lg leading-snug text-(--pixel-accent)">
        {turnBanner(battle.turn, enemyName)}
      </p>
      {tag && <p className="mt-1 text-lg text-(--pixel-warn)">{tag}</p>}
      <p className="mt-3 text-2xl leading-snug">{asking.question.question}</p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {asking.question.choices.map((choice, index) => (
          <li key={choice} className="flex">
            <button type="button" onClick={() => onChoose(index)} className="pixel-choice flex-1">
              <span className="text-(--pixel-accent)">{CHOICE_LETTERS[index]}</span>
              <span>{choice}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The poison line under the result sentence: a waiting message while the tick is pending, then
 * what the poison did. An announced line is a status area that stays on the page even when empty,
 * because screen readers only read out changes inside one that already exists.
 */
function PoisonLine({
  battle,
  isPoisonPending,
  isAnnounced,
}: {
  battle: BattleState;
  isPoisonPending: boolean;
  isAnnounced: boolean;
}) {
  const line = poisonStatusLine(battle.lastResult!, {
    pending: isPoisonPending,
    stillPoisoned: battle.poison !== null,
    knockedOut: battle.playerHp === 0,
  });
  if (!line && !isAnnounced) return null;
  return (
    <p
      role={isAnnounced ? "status" : undefined}
      aria-hidden={isAnnounced ? undefined : true}
      className={line ? "mt-2 text-xl text-(--pixel-poison)" : undefined}
    >
      {line}
    </p>
  );
}

/** What the dialogue box says while a cutscene plays. Clicking it skips the scene. */
function CutscenePanel({
  battle,
  enemyName,
  enemy,
  isPoisonPending,
  onSkip,
}: {
  battle: BattleState;
  enemyName: string;
  enemy: EnemyId;
  /** True while the hit is shown alone, before the poison tick lands. */
  isPoisonPending: boolean;
  onSkip: () => void;
}) {
  return (
    <section onClick={onSkip} className="pixel-dialogue mt-6 cursor-pointer">
      {/* Hidden from screen readers: the result panel that follows announces the same thing. */}
      <p aria-hidden="true" className={DIALOGUE_HEADING}>
        {describeResult(battle.lastResult!, enemyName, enemy)}
      </p>
      {!isPoisonPending && <PoisonLine battle={battle} isPoisonPending={false} isAnnounced={false} />}
      <p className="mt-3 flex items-center gap-2 text-lg text-(--pixel-accent)">
        <span aria-hidden="true" className="pixel-arrow-right shrink-0" />
        Click or press Enter to skip
      </p>
    </section>
  );
}

function ResultPanel({
  battle,
  enemyName,
  enemy,
  isPoisonPending,
  onContinue,
}: {
  battle: BattleState;
  enemyName: string;
  enemy: EnemyId;
  /** True for a moment after an answer with no cutscene, so the hit shows before the poison. */
  isPoisonPending: boolean;
  onContinue: () => void;
}) {
  const result = battle.lastResult!;
  const { question, chosenIndex } = result;
  const wasRight = chosenIndex === question.correctIndex;
  return (
    <section className="pixel-dialogue mt-6">
      <p role="status" className={DIALOGUE_HEADING}>
        {describeResult(result, enemyName, enemy)}
      </p>
      <PoisonLine battle={battle} isPoisonPending={isPoisonPending} isAnnounced />
      <p className="mt-3 text-xl leading-snug">{question.question}</p>
      <p className="mt-2 text-xl">
        {wasRight
          ? `Correct: ${question.choices[question.correctIndex]}`
          : `You answered "${question.choices[chosenIndex]}". The answer was "${question.choices[question.correctIndex]}".`}
      </p>
      <p className="mt-2">{question.explanation}</p>
      <div className="mt-4 flex justify-end">
        {/* Waits for the poison, so its sentence and drain are never skipped. */}
        <button
          type="button"
          onClick={onContinue}
          disabled={isPoisonPending}
          className="pixel-button"
        >
          Continue <span aria-hidden="true" className="pixel-arrow-down" />
        </button>
      </div>
    </section>
  );
}

/**
 * Starts the run over from room 1 while it is still going. Takes two clicks, like deleting a
 * dungeon, so a stray click cannot throw away a run. The saved dungeon is never touched.
 */
function RestartRunButton({ onRestart }: { onRestart: () => void }) {
  const [isConfirming, setIsConfirming] = useState(false);

  if (!isConfirming) {
    return (
      <button type="button" onClick={() => setIsConfirming(true)} className="pixel-button mt-4">
        Restart dungeon
      </button>
    );
  }
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <span>Restart from room 1?</span>
      <button
        type="button"
        onClick={() => {
          setIsConfirming(false);
          onRestart();
        }}
        className="pixel-button pixel-button-danger"
      >
        Yes, restart
      </button>
      <button type="button" onClick={() => setIsConfirming(false)} className="pixel-button">
        Cancel
      </button>
    </div>
  );
}

/**
 * The "Battle effects" switch. Off means answers go straight to the result with no cutscene. A device
 * set to reduce motion already gets no cutscenes, so the switch is locked to Off and says why.
 */
function EffectsToggle({
  effectsOn,
  onToggle,
  isLocked,
}: {
  effectsOn: boolean;
  onToggle: () => void;
  isLocked: boolean;
}) {
  const shownOn = effectsOn && !isLocked;
  return (
    <div className="ml-auto flex flex-col items-end gap-1">
      {/* Same top margin as the Restart button beside it, so the two line up. */}
      <button
        type="button"
        onClick={onToggle}
        disabled={isLocked}
        aria-pressed={shownOn}
        aria-label="Battle effects"
        className="pixel-button mt-4"
      >
        {/* One span, because a pixel button spaces each of its pieces apart. The shorter word lets
            this sit beside "Restart dungeon" on a phone. */}
        <span>
          <span className="sm:hidden">Effects</span>
          <span className="hidden sm:inline">Battle effects</span>: {shownOn ? "On" : "Off"}
        </span>
      </button>
      {isLocked && <p className="text-sm">Your device is set to reduce motion.</p>}
    </div>
  );
}

function EndPanel({
  won,
  roomNumber,
  onRetry,
}: {
  won: boolean;
  roomNumber: number;
  onRetry: () => void;
}) {
  return (
    <section className="pixel-dialogue mt-6">
      <h2 className={DIALOGUE_HEADING}>
        {won ? "You escaped the dungeon!" : `You were defeated in room ${roomNumber}.`}
      </h2>
      <p className="mt-3">
        {won
          ? "Every question you missed along the way is worth another look. Try again to sharpen them."
          : "Try again with the same questions. The ones you missed will come back."}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={onRetry} className="pixel-button">
          Retry this dungeon
        </button>
        <Link href="/battles/new" className="pixel-button">
          New notes
        </Link>
        <Link href="/" className="pixel-button">
          Your dungeons
        </Link>
      </div>
    </section>
  );
}

/**
 * The dungeon run: an intro, then rooms of two-turn rounds, ending in a win or a
 * defeat. `questions` can grow while you play, and each move uses the latest list.
 * The scene is on screen from the intro on, so the page looks the same throughout.
 */
export function BattleScreen({
  mode,
  questions,
  startRoomIndex,
  alwaysSpecials,
}: {
  /** The dungeon's difficulty mode, which sets the level every room asks. */
  mode: DungeonMode;
  questions: StoredQuestion[];
  /** The room a run (and a restart) begins in. Only a developer ever sets this above 0. */
  startRoomIndex: number;
  /** Only a developer ever sets this: every enemy turn the rules allow is a special attack. */
  alwaysSpecials: boolean;
}) {
  const settings = useMemo(() => {
    const modeSettings = settingsForMode(mode);
    return alwaysSpecials ? alwaysSpecialSettings(modeSettings) : modeSettings;
  }, [mode, alwaysSpecials]);
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [showingResult, setShowingResult] = useState(false);
  const [shownAnswer, setShownAnswer] = useState<ShownAnswer | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const { effectsOn, setEffectsOn } = useBattleEffects();
  const openingLevel = settings.rooms[0].difficulty;
  const hasOpeningQuestions = questions.some((question) => question.difficulty === openingLevel);

  function endScene() {
    setShownAnswer((shown) => shown && { ...shown, scene: null });
    setShowingResult(true);
  }
  // One clock for your bar, whether the scene is a cutscene or a still one.
  const scene = shownAnswer?.scene ?? null;
  const playback = useCutscene(scene, endScene);
  // Only an animated scene acts like a cutscene: it has its own panel, moves the fighters and can be skipped.
  const animatedScene = shownAnswer?.isAnimated ? scene : null;
  const isPoisonPending = scene !== null && scene.poisonImpactMs !== null && !playback.poisonLanded;

  useEffect(() => {
    if (!animatedScene) return;
    const skipOnKey = (event: KeyboardEvent) => {
      if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
      event.preventDefault();
      setShownAnswer((shown) => shown && { ...shown, scene: null });
      setShowingResult(true);
    };
    window.addEventListener("keydown", skipOnKey);
    return () => window.removeEventListener("keydown", skipOnKey);
  }, [animatedScene]);

  function begin() {
    setBattle(startRun(questions, { settings }, startRoomIndex));
    setShowingResult(false);
    setShownAnswer(null);
  }

  const rooms = settings.rooms;
  const roomIndex = battle?.roomIndex ?? 0;
  const room = rooms[roomIndex];
  const isBoss = roomIndex === rooms.length - 1;
  const roomLabel = isBoss ? "Boss room" : `Room ${roomIndex + 1} of ${rooms.length - 1}`;

  function choose(choiceIndex: number) {
    const before = battle!;
    const next = answer(before, questions, choiceIndex, { settings });
    setBattle(next);
    const outcome = next.lastResult?.outcome;
    const snapshot = buildAnswerSnapshot(
      { hp: before.playerHp, poisonTurnsLeft: before.poison?.turnsLeft ?? 0 },
      next.lastResult,
    );
    // The tick is a scene of its own after the hit; it is what knocks you out only if the hit did not.
    const poisonTick = snapshot.hasTick ? { kills: next.playerHp === 0 } : undefined;
    const cutscene =
      outcome && shouldPlayCutscene({ effectsOn, prefersReducedMotion })
        ? cutsceneFor(
            outcome,
            room.character,
            finishAfter(next.status),
            next.lastResult?.special ?? false,
            poisonTick,
          )
        : null;
    setShownAnswer({
      snapshot,
      enemyHpBefore: before.enemyHp,
      scene: cutscene ?? stillScene(snapshot.hasTick),
      isAnimated: cutscene !== null,
    });
    // A still scene has nothing to watch, so the result shows at once.
    if (!cutscene) setShowingResult(true);
  }

  let body;
  if (animatedScene && battle) {
    body = (
      <CutscenePanel
        battle={battle}
        enemyName={room.enemyName}
        enemy={room.character}
        isPoisonPending={isPoisonPending}
        onSkip={endScene}
      />
    );
  } else if (!battle) {
    body = (
      <section className="pixel-dialogue mt-6">
        <h2 className={DIALOGUE_HEADING}>Ready to enter the dungeon?</h2>
        <p className="mt-3">
          Fight through {rooms.length - 1} rooms to reach the boss. Answer a question to attack, then
          answer another to dodge.
        </p>
        {!hasOpeningQuestions && (
          <p role="alert" className="mt-3 text-(--pixel-error)">
            This dungeon has no {openingLevel} questions to start with, so it can&apos;t begin. Try
            making a new dungeon from your notes.
          </p>
        )}
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={begin}
            disabled={!hasOpeningQuestions}
            className="pixel-button"
          >
            I&apos;m ready for battle
          </button>
        </div>
      </section>
    );
  } else if (showingResult && battle.lastResult) {
    body = (
      <ResultPanel
        battle={battle}
        enemyName={room.enemyName}
        enemy={room.character}
        isPoisonPending={isPoisonPending}
        onContinue={() => setShowingResult(false)}
      />
    );
  } else if (battle.status === "playing" && battle.asking) {
    body = <QuestionPanel battle={battle} enemyName={room.enemyName} onChoose={choose} />;
  } else if (battle.status === "room-cleared") {
    body = (
      <section className="pixel-dialogue mt-6">
        <h2 className={DIALOGUE_HEADING}>Room cleared!</h2>
        <p className="mt-3">
          The {room.enemyName} is defeated. You recover up to {BATTLE_SETTINGS.healBetweenRooms} HP
          before the next room.
        </p>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setBattle(nextRoom(battle, questions, { settings }))}
            className="pixel-button"
          >
            {battle.roomIndex + 1 === rooms.length - 1
              ? "Enter the boss room"
              : `Enter room ${battle.roomIndex + 2}`}
          </button>
        </div>
      </section>
    );
  } else {
    body = (
      <EndPanel
        won={battle.status === "won"}
        roomNumber={battle.roomIndex + 1}
        onRetry={begin}
      />
    );
  }

  const isRunInProgress = battle?.status === "playing" || battle?.status === "room-cleared";

  // Whoever lost stays down once the scene is over. While an animated scene plays, the scene itself
  // shows the fall, because the new state (0 HP) is already in place when the scene starts.
  const finish = battle
    ? finishToShow(battle.status, {
        animatedScenePlaying: animatedScene !== null,
        poisonPending: isPoisonPending,
      })
    : "none";

  // The bars keep their old value until the hit lands, so the drain happens with the blow. Your bar
  // then stops at the health the hit left you, until the poison tick takes the rest.
  const enemyHp =
    shownAnswer && animatedScene && !playback.impacted
      ? shownAnswer.enemyHpBefore
      : (battle?.enemyHp ?? room.enemyHp);
  const stage = answerStage(
    scene
      ? {
          hasImpact: scene.impactMs !== null,
          impacted: playback.impacted,
          poisonLanded: playback.poisonLanded,
        }
      : null,
  );
  const playerBar = playerBarView(
    {
      hp: battle?.playerHp ?? BATTLE_SETTINGS.playerMaxHp,
      poisonTurnsLeft: battle?.poison?.turnsLeft ?? 0,
    },
    shownAnswer?.snapshot ?? null,
    stage,
  );

  return (
    <div className="mt-4 flex flex-1 flex-col">
      <h2 className="sr-only">
        {roomLabel} · {room.enemyName}
      </h2>
      <div className="mt-3 flex max-h-[44rem] flex-1 flex-col px-1">
        <BattleStage
          player={{
            name: "You",
            hp: playerBar.hp,
            drainMs: playerBar.drainMs,
            poisonTurnsLeft: playerBar.poisonTurnsLeft,
            maxHp: BATTLE_SETTINGS.playerMaxHp,
            isActive: battle?.status === "playing" && battle.turn === "attack",
          }}
          enemy={{
            name: room.enemyName,
            hp: enemyHp,
            drainMs: HIT_DRAIN_MS,
            maxHp: room.enemyHp,
            isActive: battle?.status === "playing" && battle.turn === "defend",
          }}
          enemyCharacter={room.character}
          enemyDown={finish === "enemy-falls"}
          knightDown={finish === "knight-falls"}
          roomLabel={roomLabel}
          cutscene={
            animatedScene && battle?.lastResult
              ? {
                  ...playback,
                  outcome: battle.lastResult.outcome,
                  damage: battle.lastResult.damage,
                  poisonDamage: battle.lastResult.poisonDamage,
                }
              : undefined
          }
          onSkip={animatedScene ? endScene : undefined}
        />
      </div>
      {body}
      <div className="flex flex-wrap items-start justify-between gap-x-4">
        {isRunInProgress && !animatedScene && <RestartRunButton onRestart={begin} />}
        <EffectsToggle
          effectsOn={effectsOn}
          isLocked={prefersReducedMotion}
          onToggle={() => {
            if (effectsOn && animatedScene) endScene();
            setEffectsOn(!effectsOn);
          }}
        />
      </div>
    </div>
  );
}
