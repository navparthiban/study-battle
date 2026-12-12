import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { planCooldownChanges, type Cooldown, type CooldownReason } from "./cooldowns";
import type { ProviderAttempt } from "./generate";

/**
 * Reads and writes the model_cooldowns table. Skipping models is only a speed-up,
 * so every function here logs problems and carries on instead of throwing:
 * a Supabase hiccup must never stop questions from being written.
 */

type CooldownRow = { model: string; skip_until: string; reason: CooldownReason };

/** Every cooldown on record, or none if the table can't be read. */
export async function loadCooldowns(): Promise<Cooldown[]> {
  try {
    const { data, error } = await createAdminClient()
      .from("model_cooldowns")
      .select("model, skip_until, reason")
      .overrideTypes<CooldownRow[], { merge: false }>();
    if (error) throw error;
    return data.map((row) => ({
      model: row.model,
      skipUntil: new Date(row.skip_until),
      reason: row.reason,
    }));
  } catch (error) {
    console.warn("[cooldowns] could not read cooldowns, so no models are skipped:", errorText(error));
    return [];
  }
}

/** Starts or extends cooldowns for models that failed, and clears them for models that worked. */
export async function recordOutcomes(attempts: ProviderAttempt[]): Promise<void> {
  try {
    // Re-read right before writing, since another batch may have changed the
    // table while this one was waiting on the models.
    const existing = await loadCooldowns();
    const { upserts, clears } = planCooldownChanges(attempts, existing, new Date());
    const supabase = createAdminClient();

    if (upserts.length > 0) {
      const { error } = await supabase.from("model_cooldowns").upsert(
        upserts.map((cooldown) => ({
          model: cooldown.model,
          skip_until: cooldown.skipUntil.toISOString(),
          reason: cooldown.reason,
          updated_at: new Date().toISOString(),
        })),
      );
      if (error) throw error;
      for (const cooldown of upserts) {
        console.info(
          `[cooldowns] skipping ${cooldown.model} until ${cooldown.skipUntil.toISOString()} (${cooldown.reason})`,
        );
      }
    }

    if (clears.length > 0) {
      const { error } = await supabase.from("model_cooldowns").delete().in("model", clears);
      if (error) throw error;
    }
  } catch (error) {
    console.warn("[cooldowns] could not record model outcomes:", errorText(error));
  }
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : (error as { message?: string })?.message;
}
