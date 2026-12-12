"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createQuestionSet } from "@/app/battles/actions";
import type { ProviderAttempt } from "@/lib/questions/generate";
import {
  batchPlanFor,
  DUNGEON_MODES,
  type DungeonMode,
  MODE_DESCRIPTIONS,
  MODE_LABELS,
  singleLevelOf,
} from "@/lib/questions/modes";
import { DEFAULT_TITLE } from "@/lib/questions/sets";
import { PdfReadError, readPdfText } from "./readPdfText";

/** The questions that were written, ready to battle with. */
type ReadySet = {
  setId: string;
  questionCount: number;
  wasTruncated: boolean;
  /** The difficulty that was sent with the request, not whatever the picker shows now. */
  mode: DungeonMode;
};

/** Measurements for checking the "first question in under 10 seconds" target. */
type Timing = {
  pdfReadMs: number | null;
  notesCharacters: number;
  attempts: ProviderAttempt[];
  skippedModels: string[];
  lastResortModels: string[];
  failed: boolean;
  readyMs: number | null;
};

/** The timing panel is a developer tool. Next fills this in at build time, so Vercel builds drop it. */
const SHOW_TIMING = process.env.NODE_ENV !== "production";

function seconds(milliseconds: number) {
  return `${(milliseconds / 1000).toFixed(1)} s`;
}

function TimingDetails({ timing }: { timing: Timing }) {
  return (
    <details className="pixel-box mt-3 p-3 text-base">
      <summary className="cursor-pointer font-medium">Timing details</summary>
      <ul className="mt-2 space-y-1 font-mono text-sm">
        <li>
          Reading the PDF:{" "}
          {timing.pdfReadMs === null ? "no PDF (pasted notes)" : seconds(timing.pdfReadMs)}
        </li>
        <li>Notes sent: {timing.notesCharacters.toLocaleString()} characters</li>
        {!timing.failed && (
          <li className="font-semibold">
            Click → questions saved and ready:{" "}
            {timing.readyMs === null ? "measuring…" : seconds(timing.readyMs)}
          </li>
        )}
        {timing.failed && <li className="font-semibold">Every model failed</li>}
        {timing.skippedModels.length > 0 && (
          <li>Skipped (cooling down): {timing.skippedModels.join(", ")}</li>
        )}
        {timing.lastResortModels.length > 0 && (
          <li>Last resort (cooling from a 503): {timing.lastResortModels.join(", ")}</li>
        )}
        {timing.attempts.map((attempt, index) => (
          <li key={index}>
            {attempt.model}
            {attempt.servedBy && ` → ${attempt.servedBy}`}: {attempt.outcome} in{" "}
            {seconds(attempt.milliseconds)}
            {attempt.responseCharacters !== undefined &&
              `, response ${attempt.responseCharacters.toLocaleString()} chars`}
            {attempt.detail && ` (${attempt.detail})`}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function NewBattleForm() {
  const [notes, setNotes] = useState("");
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [mode, setMode] = useState<DungeonMode>("normal");
  const [pdfStatus, setPdfStatus] = useState<string | null>(null);
  const [isReadingPdf, setIsReadingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // True when every model failed, which gets a friendlier screen than other errors.
  const [isAiBusy, setIsAiBusy] = useState(false);
  const [readySet, setReadySet] = useState<ReadySet | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [secondsWaited, setSecondsWaited] = useState(0);
  const [pdfReadMs, setPdfReadMs] = useState<number | null>(null);
  const [timing, setTiming] = useState<Timing | null>(null);
  const generateClickedAt = useRef<number | null>(null);
  // Each click on Generate starts a new run; replies from an older run are ignored.
  const currentRun = useRef(0);

  // Tick a seconds counter while waiting for the questions.
  useEffect(() => {
    if (!isGenerating) return;
    const timer = setInterval(() => setSecondsWaited((count) => count + 1), 1000);
    return () => clearInterval(timer);
  }, [isGenerating]);

  /** Records how long since the click, once the browser has painted the change. */
  function recordReadyAfterPaint(run: number) {
    requestAnimationFrame(() => {
      const clickedAt = generateClickedAt.current;
      if (clickedAt === null || run !== currentRun.current) return;
      const elapsed = performance.now() - clickedAt;
      setTiming((current) => (current ? { ...current, readyMs: elapsed } : current));
      if (SHOW_TIMING) console.info(`[questions] click to questions ready: ${Math.round(elapsed)} ms`);
    });
  }

  async function handlePdfChosen(file: File | undefined) {
    if (!file) return;
    setError(null);
    setPdfStatus(null);
    setIsReadingPdf(true);
    const readStartedAt = performance.now();
    try {
      const text = await readPdfText(file);
      const readMs = performance.now() - readStartedAt;
      setPdfReadMs(readMs);
      console.info(`[questions] read PDF in ${Math.round(readMs)} ms`);
      setNotes(text);
      setTitle(file.name.replace(/\.pdf$/i, ""));
      setPdfStatus(`Read ${file.name}. Check the text below, then generate questions.`);
    } catch (readError) {
      setError(
        readError instanceof PdfReadError
          ? readError.message
          : "Something went wrong reading that PDF. Try pasting the notes instead.",
      );
    } finally {
      setIsReadingPdf(false);
    }
  }

  async function handleGenerate() {
    const run = ++currentRun.current;
    const requestedMode = mode;
    setError(null);
    setIsAiBusy(false);
    setReadySet(null);
    setTiming(null);
    setSecondsWaited(0);
    setIsGenerating(true);
    generateClickedAt.current = performance.now();

    const result = await createQuestionSet(notes, title, requestedMode);
    if (run !== currentRun.current) return;
    setIsGenerating(false);

    if (result.error !== undefined) {
      if (result.failedBatch) {
        setIsAiBusy(true);
        setTiming({
          pdfReadMs,
          notesCharacters: result.failedBatch.notesCharacters,
          attempts: result.failedBatch.attempts,
          skippedModels: result.failedBatch.skippedModels,
          lastResortModels: result.failedBatch.lastResortModels,
          failed: true,
          readyMs: null,
        });
      } else {
        setError(result.error);
      }
      return;
    }
    setTiming({
      pdfReadMs,
      notesCharacters: result.notesCharacters,
      attempts: result.attempts,
      skippedModels: result.skippedModels,
      lastResortModels: result.lastResortModels,
      failed: false,
      readyMs: null,
    });
    setReadySet({
      setId: result.setId,
      questionCount: result.questions.length,
      wasTruncated: result.wasTruncated,
      mode: requestedMode,
    });
    recordReadyAfterPaint(run);
  }

  const isBusy = isGenerating || isReadingPdf;

  return (
    <div className="mt-6 flex flex-col gap-4">
      <section className="pixel-dialogue flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label htmlFor="pdf" className="font-medium">
            Upload a PDF{" "}
            <span className="text-base font-normal opacity-70">(lecture slides or notes)</span>
          </label>
          <input
            id="pdf"
            type="file"
            accept="application/pdf"
            disabled={isBusy}
            onChange={(event) => handlePdfChosen(event.target.files?.[0])}
            className="text-base file:m-[3px] file:mr-3 file:cursor-pointer file:border-0 file:bg-(--pixel-paper-dim) file:px-4 file:py-2 file:font-(family-name:--font-readable) file:text-(--pixel-ink) file:shadow-[-3px_0_0_0_var(--pixel-ink),3px_0_0_0_var(--pixel-ink),0_-3px_0_0_var(--pixel-ink),0_3px_0_0_var(--pixel-ink)] hover:file:bg-(--pixel-highlight)"
          />
          <p role="status" className="text-base opacity-70">
            {isReadingPdf ? "Reading PDF…" : pdfStatus}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="notes" className="font-medium">
            Or paste your notes
          </label>
          <textarea
            id="notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={12}
            placeholder="Paste lecture notes, a study guide, or textbook sections here…"
            className="pixel-input"
          />
          <p className="text-base opacity-70">{notes.trim().length.toLocaleString()} characters</p>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="title" className="font-medium">
            Name this dungeon
          </label>
          <input
            id="title"
            type="text"
            value={title}
            maxLength={100}
            onChange={(event) => setTitle(event.target.value)}
            className="pixel-input"
          />
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="font-medium">Difficulty</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {DUNGEON_MODES.map((option) => (
              <label key={option} className="pixel-option">
                <input
                  type="radio"
                  name="mode"
                  value={option}
                  checked={mode === option}
                  onChange={() => setMode(option)}
                  disabled={isBusy}
                />
                <span>
                  <span className="font-medium">{MODE_LABELS[option]}</span>{" "}
                  <span className="text-base opacity-70">{MODE_DESCRIPTIONS[option]}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="text-base opacity-70">
            You choose this once. A dungeon keeps its difficulty.
          </p>
        </fieldset>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={isBusy || notes.trim().length === 0}
          className="pixel-button w-[calc(100%-6px)]"
        >
          {isGenerating ? `Writing your first questions… ${secondsWaited}s` : "Generate questions"}
        </button>

        {error && (
          <p role="alert" className="text-base text-(--pixel-error)">
            {error}
          </p>
        )}
      </section>
      {isAiBusy && (
        <section role="alert" className="pixel-box p-4">
          <h2 className="text-xl text-(--pixel-warn)">The AI is busy right now</h2>
          <p className="mt-1 text-base">
            The free AI services we use are overloaded. Try again in a few minutes, or play the
            sample dungeon while you wait.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isBusy}
              className="pixel-button"
            >
              Try again
            </button>
            <Link
              href="/battles/sample"
              prefetch={false}
              className="pixel-button"
            >
              Play the sample dungeon
            </Link>
          </div>
        </section>
      )}
      {SHOW_TIMING && !readySet && timing && <TimingDetails timing={timing} />}

      {readySet && (
        <section className="pixel-box p-4">
          <h2 className="text-xl">
            {readySet.questionCount} {batchPlanFor(readySet.mode).first} questions are ready
          </h2>
          <p role="status" className="mt-1 text-base">
            {singleLevelOf(readySet.mode) === null
              ? "Saved to your account. Harder questions get written while you play."
              : `Saved to your account. More ${batchPlanFor(readySet.mode).first} questions get written while you play.`}
          </p>
          {readySet.wasTruncated && (
            <p className="mt-1 text-base text-(--pixel-warn)">
              Your notes were very long, so only the first part was used. Try one lecture at a time.
            </p>
          )}
          <Link
            href={`/battles/${readySet.setId}`}
            className="pixel-button mt-4"
          >
            I&apos;m ready for battle
          </Link>
          {SHOW_TIMING && timing && <TimingDetails timing={timing} />}
        </section>
      )}
    </div>
  );
}
