import type { ProviderAttempt, QuestionProvider } from "./generate";

/**
 * The rules for skipping models that just failed. Everything here is pure, so
 * it can be tested without a database; cooldownStore.ts does the reading and
 * writing.
 */

export type CooldownReason = "overloaded" | "stalled" | "quota";

export type Cooldown = {
  model: string;
  skipUntil: Date;
  reason: CooldownReason;
};

const MINUTE_MS = 60_000;
/** A 502 or 503: the model is busy or briefly down, which usually passes quickly. */
export const OVERLOADED_COOLDOWN_MS = 2 * MINUTE_MS;
/** A timeout: the model accepted the request but never answered. */
export const STALLED_COOLDOWN_MS = 5 * MINUTE_MS;
/** A 429 without Google's own retry hint: our key hit a free-tier limit. */
export const QUOTA_COOLDOWN_MS = 60 * MINUTE_MS;

/**
 * How long to skip a model after this attempt, or null when the failure says
 * nothing about the model being unavailable (a bad reply, too few questions,
 * or another HTTP error).
 */
export function cooldownFor(
  attempt: ProviderAttempt,
): { reason: CooldownReason; durationMs: number } | null {
  if (attempt.outcome !== "failed") return null;
  if (attempt.status === 429) {
    return { reason: "quota", durationMs: attempt.retryAfterMs ?? QUOTA_COOLDOWN_MS };
  }
  // A 502 means the host behind a router (like OpenRouter) failed, which is
  // effectively the same as a 503: busy or briefly down, and usually back soon.
  if (attempt.status === 502 || attempt.status === 503) {
    return { reason: "overloaded", durationMs: OVERLOADED_COOLDOWN_MS };
  }
  if (attempt.timedOut) return { reason: "stalled", durationMs: STALLED_COOLDOWN_MS };
  return null;
}

/**
 * Orders the chain around cooldowns. Models that aren't cooling go first.
 * Models cooling from a 503 go last, as a last resort: a 503 fails fast and
 * often passes within minutes, so they're worth one more try once everything
 * else has failed. Models cooling from a stall or a 429 are dropped, because a
 * stall costs the full timeout and a quota limit won't have reset yet. Backup
 * models go after all of that, in the same order: available, then last resort.
 */
export function availableProviders(
  providers: QuestionProvider[],
  cooldowns: Cooldown[],
  now: Date,
): { providers: QuestionProvider[]; skippedModels: string[]; lastResortModels: string[] } {
  const coolingReason = new Map(
    cooldowns
      .filter((cooldown) => cooldown.skipUntil > now)
      .map((cooldown) => [cooldown.model, cooldown.reason]),
  );
  const available = providers.filter((p) => !coolingReason.has(p.name));
  const lastResort = providers.filter((p) => coolingReason.get(p.name) === "overloaded");
  const skipped = providers.filter(
    (p) => coolingReason.has(p.name) && coolingReason.get(p.name) !== "overloaded",
  );
  // Backups from another company (OpenRouter) come after every main model,
  // including the main models' last-resort tries.
  const main = (p: QuestionProvider) => !p.isBackup;
  const backup = (p: QuestionProvider) => Boolean(p.isBackup);
  return {
    providers: [
      ...available.filter(main),
      ...lastResort.filter(main),
      ...available.filter(backup),
      ...lastResort.filter(backup),
    ],
    skippedModels: skipped.map((p) => p.name),
    lastResortModels: lastResort.map((p) => p.name),
  };
}

/**
 * Works out what to write to the table after a batch: a cooldown for each
 * model that failed in a way that means "unavailable", and a cleared row for
 * each model that succeeded. An existing cooldown is never shortened.
 */
export function planCooldownChanges(
  attempts: ProviderAttempt[],
  existing: Cooldown[],
  now: Date,
): { upserts: Cooldown[]; clears: string[] } {
  const upserts: Cooldown[] = [];
  const clears: string[] = [];

  for (const attempt of attempts) {
    if (attempt.outcome === "success") {
      clears.push(attempt.model);
      continue;
    }
    const cooldown = cooldownFor(attempt);
    if (!cooldown) continue;

    const skipUntil = new Date(now.getTime() + cooldown.durationMs);
    const current = existing.find((row) => row.model === attempt.model);
    if (current && current.skipUntil >= skipUntil) continue;
    upserts.push({ model: attempt.model, skipUntil, reason: cooldown.reason });
  }

  return { upserts, clears };
}
