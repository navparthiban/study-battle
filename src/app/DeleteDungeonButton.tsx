"use client";

import { useState, useTransition } from "react";
import { deleteQuestionSet } from "@/app/battles/actions";

/**
 * Sits beside a dungeon's link on the home page. Deleting takes two clicks: Delete,
 * then "Yes, delete". When the dungeon is gone, the page refreshes and this row with it.
 * Rendered inside a wrapping flex row, so the error line can take the full width below.
 */
export function DeleteDungeonButton({ setId, title }: { setId: string; title: string }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, startDeleting] = useTransition();

  function confirmDelete() {
    setError(null);
    startDeleting(async () => {
      const result = await deleteQuestionSet(setId);
      if (!result.ok) {
        setError(result.error);
        setIsConfirming(false);
      }
    });
  }

  return (
    <>
      {isConfirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span>Delete this dungeon?</span>
          <button
            type="button"
            onClick={confirmDelete}
            disabled={isDeleting}
            className="pixel-button pixel-button-danger"
          >
            {isDeleting ? "Deleting…" : "Yes, delete"}
          </button>
          <button
            type="button"
            onClick={() => setIsConfirming(false)}
            disabled={isDeleting}
            className="pixel-button"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setIsConfirming(true);
          }}
          aria-label={`Delete ${title}`}
          className="pixel-button"
        >
          Delete
        </button>
      )}
      {error && (
        <p role="alert" className="w-full text-base text-(--pixel-error)">
          {error}
        </p>
      )}
    </>
  );
}
