"use client";

import { statusNote, type BatchFailure } from "@/lib/questions/dungeonStatus";
import { describeCounts, type DungeonMode } from "@/lib/questions/modes";
import type { Difficulty } from "@/lib/questions/questions";
import type { countByDifficulty } from "@/lib/questions/sets";

/** Shows how many questions the dungeon has, and what is still being written. */
export function DungeonStatus({
  counts,
  mode,
  writing,
  failures,
  hasBatchesToWrite,
  onRetry,
}: {
  counts: ReturnType<typeof countByDifficulty>;
  mode: DungeonMode;
  writing: Difficulty | null;
  failures: BatchFailure[];
  hasBatchesToWrite: boolean;
  onRetry: () => void;
}) {
  const note = statusNote({ isWriting: writing !== null, failures, hasBatchesToWrite });
  return (
    <div role="status" className="pixel-box mt-4 p-4">
      <p>
        Questions ready: {describeCounts(counts, mode)}
        {writing && ` · writing ${writing} questions…`}
      </p>
      {note === "ai-busy" && (
        <>
          <p className="mt-2 text-base text-(--pixel-warn)">
            The AI is busy right now. You&apos;ll get repeat questions in the later rooms.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="pixel-button mt-3"
          >
            Try again
          </button>
        </>
      )}
      {note === "notes-ran-out" && (
        <p className="mt-2 text-base text-(--pixel-warn)">
          Your notes didn&apos;t have enough material for more new questions, so later rooms will
          repeat some. Longer notes make bigger dungeons.
        </p>
      )}
      {note === "all-ready" && <p className="mt-2 text-base">All questions ready.</p>}
    </div>
  );
}
