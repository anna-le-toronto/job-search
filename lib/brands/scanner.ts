import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import { scanBrand } from "./sources";
import { computeMomentum } from "./momentum";
import { isRelevant } from "./relevance";
import type { BrandPosting, BrandRow, ScanStatus } from "./types";

/**
 * Run a single scan for one brand, compute momentum vs the previous
 * snapshot, persist a new snapshot row. Staggered to be polite to
 * upstream APIs when called in a loop.
 */
export interface ScanOutcome {
  brandId: string;
  slug: string;
  status: ScanStatus;
  error?: string;
  totalPostings: number;
  relevantPostings: number;
  momentum: number | null;
}

export async function runBrandScan(brand: BrandRow): Promise<ScanOutcome> {
  const supabase = getSupabaseServer();

  // Fetch postings via the source dispatcher — never throws.
  const result = await scanBrand(brand);
  const postings = result.postings;

  const relevant = postings.filter((p) => isRelevant(p.relevance));
  const other = postings.filter((p) => !isRelevant(p.relevance));

  // Look up the previous snapshot for this brand for delta scoring.
  const { data: prev } = await supabase
    .from("brand_snapshots")
    .select("total_postings, relevant_postings")
    .eq("brand_id", brand.id)
    .order("scanned_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const hasPostings = result.status === "ok";
  const breakdown = hasPostings
    ? computeMomentum({
        totalPostings: postings.length,
        relevantPostings: relevant.length,
        prevTotal: prev?.total_postings ?? null,
        prevRelevant: prev?.relevant_postings ?? null,
        postings,
      })
    : null;

  const snapshot = {
    brand_id: brand.id,
    scanned_at: new Date().toISOString(),
    scan_status: result.status,
    scan_error: result.error ?? null,
    total_postings: hasPostings ? postings.length : 0,
    relevant_postings: hasPostings ? relevant.length : 0,
    hiring_momentum: breakdown?.momentum ?? null,
    relevance_score: breakdown?.relevance ?? null,
    freshness_score: breakdown?.freshness ?? null,
    postings: hasPostings
      ? {
          relevant: trim(relevant),
          other: trim(other),
        }
      : null,
  };

  const { error } = await supabase.from("brand_snapshots").insert(snapshot);
  if (error) throw new Error(`runBrandScan insert failed: ${error.message}`);

  return {
    brandId: brand.id,
    slug: brand.slug,
    status: result.status,
    error: result.error,
    totalPostings: snapshot.total_postings,
    relevantPostings: snapshot.relevant_postings,
    momentum: breakdown?.momentum ?? null,
  };
}

/** Scan a list of brands sequentially with a small gap between each. */
export async function runBrandScans(
  brands: BrandRow[],
  opts: { gapMs?: number } = {}
): Promise<ScanOutcome[]> {
  const gap = opts.gapMs ?? 250;
  const out: ScanOutcome[] = [];
  for (const b of brands) {
    try {
      out.push(await runBrandScan(b));
    } catch (e) {
      out.push({
        brandId: b.id,
        slug: b.slug,
        status: "failed",
        error: e instanceof Error ? e.message : String(e),
        totalPostings: 0,
        relevantPostings: 0,
        momentum: null,
      });
    }
    if (gap > 0) await new Promise((r) => setTimeout(r, gap));
  }
  return out;
}

// Cap postings we store per snapshot. Keeps rows small; full lists can
// always be fetched live on the next scan.
const MAX_STORED = 30;
function trim(ps: BrandPosting[]): BrandPosting[] {
  return ps.slice(0, MAX_STORED);
}
