"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addQuestionsToSet } from "@/app/battles/actions";
import type { BatchFailure } from "@/lib/questions/dungeonStatus";
import type { Difficulty } from "@/lib/questions/questions";
import type { StoredQuestion } from "@/lib/questions/sets";

/**
 * Holds a dungeon's questions and writes the missing medium and hard batches one
 * at a time in the background, so the battle can start without waiting for them.
 * A batch that fails does not stop the others (`failures` says why each one failed),
 * and `retry` (or a reload) retries only what is missing.
 */
export function useDungeonQuestions(
  setId: string,
  initialQuestions: StoredQuestion[],
  batchesToWrite: Difficulty[],
) {
  const [questions, setQuestions] = useState(initialQuestions);
  // Starts on the first batch so the first render already says it is being written, instead of
  // briefly showing "All questions ready." before the effect runs.
  const [writing, setWriting] = useState<Difficulty | null>(batchesToWrite[0] ?? null);
  const [failures, setFailures] = useState<BatchFailure[]>([]);
  const isRunning = useRef(false);
  const hasStarted = useRef(false);

  const writeMissingBatches = useCallback(async () => {
    if (isRunning.current) return;
    isRunning.current = true;
    setFailures([]);

    const failed: BatchFailure[] = [];
    for (const level of batchesToWrite) {
      setWriting(level);
      const result = await addQuestionsToSet(setId, level);
      if (result.questions) setQuestions(result.questions);
      if (!result.ok) failed.push(result.reason ?? "ai-busy");
    }
    setWriting(null);
    setFailures(failed);
    isRunning.current = false;
  }, [setId, batchesToWrite]);

  // In development React runs effects twice, so a ref keeps the batches from being asked for twice.
  useEffect(() => {
    if (hasStarted.current || batchesToWrite.length === 0) return;
    hasStarted.current = true;
    void writeMissingBatches();
  }, [batchesToWrite, writeMissingBatches]);

  return {
    questions,
    writing,
    failures,
    hasBatchesToWrite: batchesToWrite.length > 0,
    retry: writeMissingBatches,
  };
}
