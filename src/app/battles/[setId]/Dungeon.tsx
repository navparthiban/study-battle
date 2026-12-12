"use client";

import type { Difficulty } from "@/lib/questions/questions";
import type { DungeonMode } from "@/lib/questions/modes";
import { countByDifficulty, type StoredQuestion } from "@/lib/questions/sets";
import { BattleScreen } from "./BattleScreen";
import { DungeonStatus } from "./DungeonStatus";
import { useDungeonQuestions } from "./useDungeonQuestions";

/** One dungeon: the question counts at the top and the battle below, which does not wait for the background batches. */
export function Dungeon({
  setId,
  mode,
  initialQuestions,
  batchesToWrite,
  startRoomIndex,
  alwaysSpecials,
}: {
  setId: string;
  /** The dungeon's difficulty mode, which sets the level every room asks. */
  mode: DungeonMode;
  initialQuestions: StoredQuestion[];
  /** Empty when nothing is missing, or when the set is not the player's to add to. */
  batchesToWrite: Difficulty[];
  /** Which room a run starts in; always 0 outside development. */
  startRoomIndex: number;
  /** Development only: every enemy turn the rules allow is a special attack. Always false in production. */
  alwaysSpecials: boolean;
}) {
  const { questions, writing, failures, hasBatchesToWrite, retry } = useDungeonQuestions(
    setId,
    initialQuestions,
    batchesToWrite,
  );
  return (
    <>
      <DungeonStatus
        counts={countByDifficulty(questions)}
        mode={mode}
        writing={writing}
        failures={failures}
        hasBatchesToWrite={hasBatchesToWrite}
        onRetry={() => void retry()}
      />
      <BattleScreen
        mode={mode}
        questions={questions}
        startRoomIndex={startRoomIndex}
        alwaysSpecials={alwaysSpecials}
      />
    </>
  );
}
