import { ProviderError, type QuestionProvider } from "./generate";

/**
 * The first batch must reach the screen fast, so it starts with Flash-Lite
 * (about 3 s for 10 questions in testing) and gives up on a stalled model
 * after 15 s.
 */
const FIRST_BATCH_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.7-flash",
  "gemini-3.8-flash",
];
const FIRST_BATCH_TIMEOUT_MS = 15_000;

/**
 * The background batch is written while the player is already battling.
 * Order chosen from testing on 2026-10-14: 3.5 Flash first because when it is
 * busy it fails fast (a 503 in 1–3 s); then 3.7 Flash, which wrote the best
 * questions but often stalls until the timeout; then Flash-Lite, which stayed up
 * all day, so at most one stall happens before a reliable model answers; and
 * 3.8 Flash last, because it also stalls. 25 s per model limits time lost to a stall.
 */
const BACKGROUND_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.7-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
];
const BACKGROUND_TIMEOUT_MS = 25_000;

/** The exact JSON shape Gemini must reply with. */
const QUESTIONS_JSON_SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          choices: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 },
          correctIndex: { type: "integer", minimum: 0, maximum: 3 },
          explanation: { type: "string" },
          topic: { type: "string" },
        },
        required: ["question", "choices", "correctIndex", "explanation", "topic"],
      },
    },
  },
  required: ["questions"],
};

/**
 * Reads Google's "retry in N seconds" hint from an error reply, which looks like
 * { error: { details: [{ "@type": "...RetryInfo", retryDelay: "37s" }] } }.
 * Returns undefined when there is no usable hint.
 */
export function parseRetryDelayMs(errorBody: unknown): number | undefined {
  const details = (errorBody as { error?: { details?: unknown } })?.error?.details;
  if (!Array.isArray(details)) return undefined;
  for (const detail of details) {
    const delay = (detail as { retryDelay?: unknown })?.retryDelay;
    const match = typeof delay === "string" ? /^(\d+(?:\.\d+)?)s$/.exec(delay) : null;
    if (match) return Math.round(Number(match[1]) * 1000);
  }
  return undefined;
}

/** Turns a timeout into a ProviderError, so the model gets a "stalled" cooldown. */
async function reportingTimeouts<T>(name: string, timeoutMs: number, request: () => Promise<T>) {
  try {
    return await request();
  } catch (error) {
    // AbortSignal.timeout rejects with a "TimeoutError" when time runs out.
    if ((error as Error).name === "TimeoutError") {
      throw new ProviderError(`${name} timed out after ${timeoutMs} ms`, { timedOut: true });
    }
    throw error;
  }
}

function geminiProvider(model: string, apiKey: string, timeoutMs: number): QuestionProvider {
  return {
    name: model,
    generate: (prompt) =>
      reportingTimeouts(model, timeoutMs, () => requestGemini(model, apiKey, timeoutMs, prompt)),
  };
}

async function requestGemini(model: string, apiKey: string, timeoutMs: number, prompt: string) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: QUESTIONS_JSON_SCHEMA,
          // Writing questions from notes needs little reasoning; the default
          // "thinking" made replies take about a minute instead of seconds.
          // "low" is the lowest level 3.7 Flash accepts.
          thinkingConfig: { thinkingLevel: "low" },
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    },
  );
  if (!response.ok) {
    const errorBody = await response.json().catch(() => undefined);
    throw new ProviderError(`${model} returned HTTP ${response.status}`, {
      status: response.status,
      retryAfterMs: parseRetryDelayMs(errorBody),
    });
  }

  const body = await response.json();
  const text: string | undefined = body?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error(`${model} returned no text`);
  return { reply: JSON.parse(text) };
}

/**
 * The OpenRouter backup models, tried in this order after every Gemini model.
 * Free models come and go, so this list is the one place to update. Chosen on
 * 2026-10-17 from the free models that support structured output: with thinking
 * off, all three marked every Lecture 15 answer key correctly (nemotron-3.5 in
 * 3 s, the 120b model in 13 s, dots in 8 s). Both Nvidia models share one host
 * and stalled together that evening, so dots (hosted by AtlasCloud) is third.
 * The random openrouter/free router was rejected: it took 25-45 s and once
 * picked a tiny model that marked wrong answers correct.
 */
export const OPENROUTER_MODELS = [
  "nvidia/nemotron-3.5-super-vl:free",
  "nvidia/nemotron-3-super-120b-a12b:free",
  "dots-studio/dots-3-note-preview:free",
];

/** The request body for one OpenRouter model. */
export function buildOpenRouterRequest(model: string, prompt: string) {
  return {
    model,
    messages: [{ role: "user", content: prompt }],
    response_format: {
      type: "json_schema",
      json_schema: { name: "questions", strict: true, schema: QUESTIONS_JSON_SCHEMA },
    },
    // With thinking on, these models spent about 90% of each reply thinking
    // and took 45-100 s; with it off they answered in 3-13 s, still correctly.
    reasoning: { effort: "none" },
    // Only use hosts that support every parameter above.
    provider: { require_parameters: true },
  };
}

/**
 * Reads the questions from an OpenRouter reply. `servedBy` is only filled in
 * if OpenRouter answered with a different model than the one requested.
 */
export function parseOpenRouterReply(model: string, body: unknown) {
  const reply = body as {
    model?: string;
    choices?: { message?: { content?: string } }[];
    error?: { code?: number; message?: string };
  };
  // OpenRouter can report an upstream model's failure inside a 200 reply.
  if (reply?.error) {
    throw new ProviderError(`${model} error: ${reply.error.message ?? "unknown"}`, {
      status: reply.error.code,
    });
  }
  const text = reply?.choices?.[0]?.message?.content;
  if (!text) throw new Error(`${model} returned no text`);
  const servedBy = reply.model && reply.model !== model ? reply.model : undefined;
  return { reply: JSON.parse(text), servedBy };
}

/**
 * How long until OpenRouter's rate limit resets, from its X-RateLimit-Reset
 * header (a time in milliseconds since 1970). Undefined if missing or already past.
 */
export function rateLimitResetMs(header: string | null, now: number) {
  const resetAt = Number(header);
  if (!header || !Number.isFinite(resetAt) || resetAt <= now) return undefined;
  return resetAt - now;
}

function openRouterProvider(model: string, apiKey: string, timeoutMs: number): QuestionProvider {
  return {
    name: model,
    isBackup: true,
    generate: (prompt) =>
      reportingTimeouts(model, timeoutMs, async () => {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify(buildOpenRouterRequest(model, prompt)),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!response.ok) {
          throw new ProviderError(`${model} returned HTTP ${response.status}`, {
            status: response.status,
            retryAfterMs: rateLimitResetMs(response.headers.get("X-RateLimit-Reset"), Date.now()),
          });
        }
        return parseOpenRouterReply(model, await response.json());
      }),
  };
}

/**
 * The OpenRouter backup models, or none when OPENROUTER_API_KEY isn't set, so a
 * fresh clone without an OpenRouter key still works with Gemini alone.
 */
export function getOpenRouterProviders(timeoutMs: number): QuestionProvider[] {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    console.info("[questions] OPENROUTER_API_KEY is not set, so there is no OpenRouter backup");
    return [];
  }
  return OPENROUTER_MODELS.map((model) => openRouterProvider(model, key, timeoutMs));
}

/** Reads the key from a server-only environment variable (no NEXT_PUBLIC_ prefix). */
function getGeminiKey() {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    throw new Error("GEMINI_API_KEY is not set. Add it to .env.local.");
  }
  return geminiKey;
}

/** Fallback chain for the first questions shown, tuned for speed, then the OpenRouter backup. */
export function getFirstBatchProviders(): QuestionProvider[] {
  const key = getGeminiKey();
  return [
    ...FIRST_BATCH_MODELS.map((model) => geminiProvider(model, key, FIRST_BATCH_TIMEOUT_MS)),
    ...getOpenRouterProviders(FIRST_BATCH_TIMEOUT_MS),
  ];
}

/** Fallback chain for questions written in the background, tuned for quality, then the OpenRouter backup. */
export function getBackgroundProviders(): QuestionProvider[] {
  const key = getGeminiKey();
  return [
    ...BACKGROUND_MODELS.map((model) => geminiProvider(model, key, BACKGROUND_TIMEOUT_MS)),
    ...getOpenRouterProviders(BACKGROUND_TIMEOUT_MS),
  ];
}
