import { NextResponse } from "next/server";
import { ingestJobs } from "@/lib/jobs/ingest";
import { fetchAdzunaJobs, type AdzunaQuery } from "@/lib/jobs/sources/adzuna";

/**
 * POST /api/refresh/adzuna
 *
 * Runs the Saturday Adzuna pass. Hits Adzuna's public API for a set of
 * Director-level keyword/location combos aligned with the CLAUDE.md rubric,
 * filters to Director+ titles locally, normalizes, and runs through the
 * standard ingest pipeline (including dedup against Indeed/LinkedIn rows).
 *
 * Auth: Bearer token matching REFRESH_API_SECRET.
 *
 * Body (optional):
 *   {
 *     queries?: AdzunaQuery[],       // override the default query set
 *     directorOnly?: boolean          // default true
 *   }
 *
 * Default query set covers Michael's target:
 *   - Director Ecommerce / Toronto
 *   - Director Performance Marketing / Toronto
 *   - Director Growth / Toronto
 *   - Director DTC / Toronto
 *   - VP Marketing / Toronto
 *   - Head of Ecommerce / Toronto
 *
 * All queries are Ontario/Canada scoped with max_days_old=30 to match the
 * Saturday workflow (roles posted in the last month).
 */
export const runtime = "nodejs";
export const maxDuration = 60;

const DEFAULT_QUERIES: AdzunaQuery[] = [
  { what: "Director Ecommerce", where: "Toronto", country: "ca", max_days_old: 30 },
  { what: "Director Performance Marketing", where: "Toronto", country: "ca", max_days_old: 30 },
  { what: "Director Growth", where: "Toronto", country: "ca", max_days_old: 30 },
  { what: "Director DTC", where: "Toronto", country: "ca", max_days_old: 30 },
  { what: "VP Marketing", where: "Toronto", country: "ca", max_days_old: 30 },
  { what: "Head of Ecommerce", where: "Toronto", country: "ca", max_days_old: 30 },
];

export async function POST(req: Request) {
  const secret = process.env.REFRESH_API_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Server misconfigured: REFRESH_API_SECRET not set" },
      { status: 500 }
    );
  }
  const token = (req.headers.get("authorization") ?? "").replace(
    /^Bearer\s+/i,
    ""
  );
  if (token !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { queries?: AdzunaQuery[]; directorOnly?: boolean } = {};
  try {
    const text = await req.text();
    if (text.trim().length > 0) body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const queries = body.queries ?? DEFAULT_QUERIES;
  const directorOnly = body.directorOnly !== false; // default true

  let fetchResult;
  try {
    fetchResult = await fetchAdzunaJobs({ queries, directorOnly });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }

  if (fetchResult.jobs.length === 0) {
    return NextResponse.json({
      run_id: null,
      new: 0,
      updated: 0,
      duplicates: 0,
      total: 0,
      jobs: [],
      fetch_meta: {
        raw_fetched: fetchResult.fetched,
        director_level: fetchResult.directorLevel,
        errors: fetchResult.errors,
      },
    });
  }

  try {
    const result = await ingestJobs(fetchResult.jobs, { source: "adzuna" });
    return NextResponse.json({
      ...result,
      fetch_meta: {
        raw_fetched: fetchResult.fetched,
        director_level: fetchResult.directorLevel,
        errors: fetchResult.errors,
      },
    });
  } catch (e) {
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : String(e),
        fetch_meta: {
          raw_fetched: fetchResult.fetched,
          director_level: fetchResult.directorLevel,
          errors: fetchResult.errors,
        },
      },
      { status: 500 }
    );
  }
}
