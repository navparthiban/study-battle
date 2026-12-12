/**
 * Opt-in check against the real Gemini API, skipped during normal `npm test`
 * so it never spends free-tier quota by accident. Run it after changing the
 * prompt or model lists:
 *
 *   LIVE_LLM=1 npx vitest run src/lib/questions/live-check.test.ts
 *
 * Optional settings:
 *   LIVE_CHAIN       "first" (fast, the default), "background" (quality),
 *                    or "openrouter" (only the OpenRouter backup models)
 *   LIVE_COUNT       how many questions to ask for (default 5)
 *   LIVE_DIFFICULTY  "easy" (the default), "medium" or "hard"
 *   LIVE_MODEL       try only this one model from the chain
 *   LIVE_NOTES_FILE  read notes from this file instead of the built-in sample
 *   LIVE_OUT         save the questions and timings to this file
 */
import { readFileSync, writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { generateQuestions, minimumUsableQuestions, prepareNotes } from "./generate";
import {
  getBackgroundProviders,
  getFirstBatchProviders,
  getOpenRouterProviders,
} from "./providers";
import type { Difficulty } from "./questions";

const SAMPLE_NOTES = `Photosynthesis converts light energy into chemical energy stored in glucose. It happens in the chloroplasts of plant cells, which contain the green pigment chlorophyll.
The light-dependent reactions take place in the thylakoid membranes. They split water molecules, releasing oxygen as a by-product, and produce ATP and NADPH.
The Calvin cycle (light-independent reactions) takes place in the stroma. It uses ATP and NADPH to fix carbon dioxide into a three-carbon sugar called G3P, which the plant uses to build glucose.
The enzyme RuBisCO catalyzes the first step of carbon fixation in the Calvin cycle. It is thought to be the most abundant protein on Earth.
Factors that limit the rate of photosynthesis include light intensity, carbon dioxide concentration, and temperature. Above an optimal temperature, enzymes begin to denature and the rate falls.
C4 and CAM plants have adaptations that reduce photorespiration in hot, dry climates. CAM plants such as cacti open their stomata at night to take in carbon dioxide.`;

const KEYS_TO_LOAD = ["GEMINI_API_KEY", "OPENROUTER_API_KEY"];

function loadKeysFromEnvFile() {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const [name, ...rest] = line.split("=");
    if (KEYS_TO_LOAD.includes(name.trim())) process.env[name.trim()] = rest.join("=").trim();
  }
}

function chosenChain() {
  if (process.env.LIVE_CHAIN === "background") return getBackgroundProviders();
  if (process.env.LIVE_CHAIN === "openrouter") {
    const openRouter = getOpenRouterProviders(25_000);
    if (openRouter.length === 0) throw new Error("OPENROUTER_API_KEY is not in .env.local");
    return openRouter;
  }
  return getFirstBatchProviders();
}

it.runIf(process.env.LIVE_LLM === "1")(
  "generates usable questions from real notes",
  async () => {
    loadKeysFromEnvFile();
    const chain = chosenChain();
    const onlyModel = process.env.LIVE_MODEL;
    const providers = chain.filter((provider) => !onlyModel || provider.name === onlyModel);
    const count = Number(process.env.LIVE_COUNT ?? 5);
    const rawNotes = process.env.LIVE_NOTES_FILE
      ? readFileSync(process.env.LIVE_NOTES_FILE, "utf8")
      : SAMPLE_NOTES;

    const difficulty = (process.env.LIVE_DIFFICULTY ?? "easy") as Difficulty;

    const result = await generateQuestions(prepareNotes(rawNotes).notes, providers, {
      count,
      difficulty,
    });

    expect(result.questions.length).toBeGreaterThanOrEqual(minimumUsableQuestions(count));
    if (process.env.LIVE_OUT) {
      writeFileSync(process.env.LIVE_OUT, JSON.stringify(result, null, 2));
    }
  },
  240_000,
);
