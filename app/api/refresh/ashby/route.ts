import { NextResponse } from "next/server";
import { ingestJobs } from "@/lib/jobs/ingest";
import { fetchAshbyJobs } from "@/lib/jobs/sources/ashby";

/**
 * POST /api/refresh/ashby
 *
 * Pulls Director+ roles from a curated list of Ashby-hosted job boards
 * (DTC, consumer-tech, fintech, health/wellness companies). Filters to
 * Toronto / remote Canada / remote North America and runs through the
 * standard ingest pipeline — fingerprint dedup collapses any cross-posts
 * with Greenhouse / LinkedIn / Adzuna rows automatically.
 *
 * Auth: Bearer token matching REFRESH_API_SECRET.
 *
 * Body (optional):
 *   {
 *     orgs?: string[],          // override the default org list
 *     directorOnly?: boolean,   // default true
 *     targetGeoOnly?: boolean   // default true
 *   }
 *
 * How to find an Ashby org slug:
 *   Job URL: https://jobs.ashbyhq.com/<orgSlug>/<jobId>
 *   API:     https://api.ashbyhq.com/posting-api/job-board/<orgSlug>
 */
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Curated Ashby org slugs — DTC, consumer-tech, health/wellness, and
 * fintech companies that are hiring Director+ in ecommerce / marketing /
 * growth. Expand this list freely; slugs that return no Director-level
 * roles are silently skipped.
 */
const DEFAULT_ORGS: string[] = [
  // ── Canadian / fintech / marketplace ───────────────────────────────────
  "hiive",          // Hiive — secondary market for private shares (Toronto)
  "wealthsimple",   // Wealthsimple — consumer fintech (Toronto)
  "koho",           // KOHO — neobank (Toronto)

  // ── DTC health / wellness ───────────────────────────────────────────────
  "eightsleep",     // Eight Sleep — smart mattress DTC (verified slug)
  "whoop",          // WHOOP — fitness wearable DTC
  "hims-and-hers",  // Hims & Hers — telehealth DTC (verified slug)
  "lemonade",       // Lemonade — insurtech / DTC

  // ── From brand seed ─────────────────────────────────────────────────────
  "prime",          // Prime Financial Technologies
];

export async function POST(req: Request) {
  const secret = process.env.REFRESH_API_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Server misconfigured: REFRESH_API_SECRET not set" },
      { status: 500 }
    );
  }
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (token !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { orgs?: string[]; directorOnly?: boolean; targetGeoOnly?: boolean } = {};
  try {
    const text = await req.text();
    if (text.trim().length > 0) body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const orgs =
    Array.isArray(body.orgs) && body.orgs.length > 0 ? body.orgs : DEFAULT_ORGS;
  const directorOnly = body.directorOnly !== false;
  const targetGeoOnly = body.targetGeoOnly !== false;

  let fetchResult;
  try {
    fetchResult = await fetchAshbyJobs({ orgs, directorOnly, targetGeoOnly });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }

  const fetchMeta = {
    raw_fetched: fetchResult.fetched,
    director_level: fetchResult.directorLevel,
    in_scope: fetchResult.inScope,
    per_org: fetchResult.perOrg,
    errors: fetchResult.errors,
  };

  if (fetchResult.jobs.length === 0) {
    return NextResponse.json({
      run_id: null,
      new: 0,
      updated: 0,
      duplicates: 0,
      total: 0,
      jobs: [],
      fetch_meta: fetchMeta,
    });
  }

  try {
    const result = await ingestJobs(fetchResult.jobs, { source: "ashby" });
    return NextResponse.json({ ...result, fetch_meta: fetchMeta });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e), fetch_meta: fetchMeta },
      { status: 500 }
    );
  }
}
