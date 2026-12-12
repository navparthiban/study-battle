"use client";

import { useEffect, useState } from "react";
import { usePrefersReducedMotion } from "@/components/usePrefersReducedMotion";
import { shouldPlayIntro } from "@/lib/intro";

const SEEN_KEY = "study-battle-intro-seen";
const TITLE_LINES = ["Welcome to", "Study Battle!"];
const LETTER_DELAY_MS = 70;
const FADE_MS = 600;

type Phase = "playing" | "fading" | "done";

function wasSeen() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "true";
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, "true");
  } catch {
    // Storage can be blocked (private windows). The intro then just plays again next visit.
  }
}

/**
 * The "Welcome to Study Battle!" screen laid over the home page: the letters drop in one by one,
 * then it waits. A click or Enter fades it away. It starts covering the page so the home page
 * never flashes underneath, and removes itself at once when it should not play.
 */
export function HomeIntro() {
  const [phase, setPhase] = useState<Phase>("playing");
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const plays = shouldPlayIntro({ alreadySeen: wasSeen(), prefersReducedMotion });
    if (plays) return;
    // Not playing: leave on the next tick, so the home page is not covered for longer than a flash.
    const timer = setTimeout(() => setPhase("done"), 0);
    return () => clearTimeout(timer);
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (phase !== "fading") return;
    // Marked only now, so development's double-run of effects cannot hide an intro that just began.
    markSeen();
    const timer = setTimeout(() => setPhase("done"), FADE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "playing") return;
    const continueOnEnter = (event: KeyboardEvent) => {
      if (event.key === "Enter") setPhase("fading");
    };
    window.addEventListener("keydown", continueOnEnter);
    return () => window.removeEventListener("keydown", continueOnEnter);
  }, [phase]);

  if (phase === "done") return null;

  let letterNumber = 0;
  return (
    <div
      onClick={() => setPhase("fading")}
      style={{ transitionDuration: `${FADE_MS}ms` }}
      className={`pixel-page fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-6 px-4 text-center transition-opacity ease-linear ${
        phase === "fading" ? "opacity-0" : "opacity-100"
      }`}
    >
      <h2 className="sr-only">{TITLE_LINES.join(" ")}</h2>
      <p aria-hidden="true" className="font-pixel text-4xl leading-snug sm:text-6xl">
        {TITLE_LINES.map((line) => (
          <span key={line} className="block">
            {Array.from(line).map((letter, index) => (
              <span
                key={index}
                className="pixel-letter-drop inline-block"
                style={{ animationDelay: `${letterNumber++ * LETTER_DELAY_MS}ms` }}
              >
                {letter === " " ? "\u00a0" : letter}
              </span>
            ))}
          </span>
        ))}
      </p>
      <p className="pixel-arrow-hint flex items-center gap-3 text-xl">
        <span aria-hidden="true" className="pixel-arrow-down" />
        Click or press Enter to continue
      </p>
    </div>
  );
}
