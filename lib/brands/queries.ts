import "server-only";
import {
  getSupabaseServer,
  getSupabaseServerOrNull,
} from "@/lib/supabase/server";
import type { BrandDashboardRow, BrandRow, BrandSeed } from "./types";

/**
 * Brand-level reads and writes. Same graceful-degradation pattern as
 * lib/jobs/queries.ts — reads return empty when Supabase isn't
 * configured, writes throw so misconfiguration is loud.
 */

export async function fetchBrandsDashboard(): Promise<BrandDashboardRow[]> {
  const supabase = getSupabaseServerOrNull();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("brands_dashboard")
    .select("*")
    .order("active", { ascending: false })
    .order("hiring_momentum", { ascending: false, nullsFirst: false })
    .order("name", { ascending: true });
  if (error) {
    console.error(`fetchBrandsDashboard failed: ${error.message}`);
    return [];
  }
  // The view coalesces prev_total to 0 when there's no prior snapshot,
  // which inflates deltas on first scan. Zero them out when we know
  // there was no comparison point.
  return (data ?? []).map((row) => {
    const r = row as BrandDashboardRow;
    if (r.prev_scanned_at == null) {
      return { ...r, delta_total: 0, delta_relevant: 0 };
    }
    return r;
  });
}

export async function fetchActiveBrands(): Promise<BrandRow[]> {
  const supabase = getSupabaseServerOrNull();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("brands")
    .select("*")
    .eq("active", true)
    .order("name", { ascending: true });
  if (error) {
    console.error(`fetchActiveBrands failed: ${error.message}`);
    return [];
  }
  return (data ?? []) as BrandRow[];
}

export async function fetchBrandBySlug(slug: string): Promise<BrandRow | null> {
  const supabase = getSupabaseServerOrNull();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("brands")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error) {
    console.error(`fetchBrandBySlug failed: ${error.message}`);
    return null;
  }
  return (data as BrandRow) ?? null;
}

/** Upsert every seed by slug. Returns count of inserted/updated rows. */
export async function upsertBrandSeeds(
  seeds: BrandSeed[]
): Promise<{ upserted: number }> {
  const supabase = getSupabaseServer();
  const rows = seeds.map((s) => ({
    slug: s.slug,
    name: s.name,
    category: s.category ?? null,
    careers_url: s.careersUrl ?? null,
    ats_provider: s.atsProvider ?? null,
    ats_token: s.atsToken ?? null,
    watchlist: s.watchlist ?? false,
    notes: s.notes ?? null,
    active: true,
    updated_at: new Date().toISOString(),
  }));
  const { error, count } = await supabase
    .from("brands")
    .upsert(rows, { onConflict: "slug", count: "exact" });
  if (error) throw new Error(`upsertBrandSeeds failed: ${error.message}`);
  return { upserted: count ?? rows.length };
}

export async function setBrandWatchlist(
  slug: string,
  watchlist: boolean
): Promise<void> {
  const supabase = getSupabaseServer();
  const { error } = await supabase
    .from("brands")
    .update({ watchlist, updated_at: new Date().toISOString() })
    .eq("slug", slug);
  if (error) throw new Error(`setBrandWatchlist failed: ${error.message}`);
}
