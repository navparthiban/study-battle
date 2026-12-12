import "server-only";

import { createClient } from "@supabase/supabase-js";

/**
 * A Supabase client that uses the secret key, so it bypasses Row Level
 * Security. Use it only for server-owned tables like model_cooldowns, never
 * for a user's own data. The "server-only" import above makes the build fail
 * if this file is ever pulled into browser code.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new Error("SUPABASE_SECRET_KEY is not set. Add it to .env.local.");
  }
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
