import "server-only";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-side Supabase client using the SERVICE_ROLE key.
 * Never expose this to the browser — all reads/writes happen via
 * server components, server actions, or route handlers.
 */

let cached: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return (
    !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !!process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

/** Throws if env vars aren't set. Use for writes. */
export function getSupabaseServer(): SupabaseClient {
  if (cached) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. " +
        "Copy .env.local.example → .env.local and fill in values from the Supabase dashboard."
    );
  }
  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}

/** Returns null if env vars aren't set. Use for reads that should degrade to empty. */
export function getSupabaseServerOrNull(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  return getSupabaseServer();
}
