import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";

/**
 * Creates a Supabase client for Server Components, Server Actions, and Route
 * Handlers. It reads the signed-in user's session from cookies, so every query
 * runs as that user and Row Level Security applies.
 */
export async function createClient() {
  // Supabase checks whether the session has expired using the current time,
  // so anything using this client must run per request, never at build time.
  await connection();
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server Components cannot set cookies. That is fine here because
            // src/proxy.ts refreshes the session cookies on every request.
          }
        },
      },
    },
  );
}
