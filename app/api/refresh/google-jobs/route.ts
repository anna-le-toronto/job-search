import { NextResponse } from "next/server";
import { ingestJobs } from "@/lib/jobs/ingest";
import {
  fetchGoogleJobs,
  type GoogleJobsQuery,
} from "@/lib/jobs/sources/google-jobs";

/**
 * POST /api/refresh/google-jobs
 *
 * Runs a SerpApi google_jobs pass. Hits the google_jobs engine for the
 * user's Director-level target queries, filters to Director+ titles,
 * normalizes, and runs through the standard ingest pipeline (dedup against
 * Indeed/LinkedIn/Adzuna rows is automatic via canonical URL fingerprinting).
 *
 * Auth: Bearer token matching REFRESH_API_SECRET.
 *
 * Body (optional):
 *   {
 *     queries?: GoogleJobsQuery[],   // override the default query set
 *     directorOnly?: boolean          // default true
 *   }
 */
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Default query set — runs LAST in the weekly Saturday pipeline, after
 * LinkedIn and Indeed. Purpose: catch Director/VP roles posted only on
 * company career pages (Workday, Greenhouse, Lever) that never cross-post.
 *
 * Budget: ~$25/mo plan (~250 searches/mo). At 4 Saturdays/month this
 * allows ~60 queries/run — we use 14 to stay well inside budget and leave
 * headroom for ad-hoc runs.
 *
 * Split: 6 Toronto/Canada queries + 8 remote Canada/US queries.
 * Fingerprint dedup in ingestJobs() collapses any overlap with LinkedIn rows.
 */
const DEFAULT_QUERIES: GoogleJobsQuery[] = [
  // ── Toronto / Canada ────────────────────────────────────────────────────
  { q: "Director Ecommerce", location: "Toronto, Ontario, Canada", chips: "month" },
  { q: "VP Marketing DTC", location: "Toronto, Ontario, Canada", chips: "month" },
  { q: "Director Growth Marketing", location: "Toronto, Ontario, Canada", chips: "month" },
  { q: "Head of Ecommerce", location: "Toronto, Ontario, Canada", chips: "month" },
  { q: "Senior Director Digital Marketing", location: "Canada", gl: "ca", chips: "month" },
  { q: "VP Ecommerce", location: "Canada", gl: "ca", chips: "month" },

  // ── Remote North America ─────────────────────────────────────────────────
  { q: "VP Digital Commerce remote", gl: "us", chips: "month" },
  { q: "Director Ecommerce remote Canada", gl: "us", chips: "month" },
  { q: "Senior Director Growth Marketing remote", gl: "us", chips: "month" },
  { q: "VP Growth Marketing consumer brand remote", gl: "us", chips: "month" },
  { q: "Director DTC Ecommerce CPG remote", gl: "us", chips: "month" },
  { q: "Head of Ecommerce DTC remote", gl: "us", chips: "month" },
  { q: "Senior Director Performance Marketing remote", gl: "us", chips: "month" },
  { q: "VP Marketing health wellness DTC remote", gl: "us", chips: "month" },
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

  let body: { queries?: GoogleJobsQuery[]; directorOnly?: boolean } = {};
  try {
    const text = await req.text();
    if (text.trim().length > 0) body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const queries = body.queries ?? DEFAULT_QUERIES;
  const directorOnly = body.directorOnly !== false;

  let fetchResult;
  try {
    fetchResult = await fetchGoogleJobs({ queries, directorOnly });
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
        skipped_known: fetchResult.skippedKnown,
        errors: fetchResult.errors,
      },
    });
  }

  try {
    const result = await ingestJobs(fetchResult.jobs, { source: "google-jobs" });
    return NextResponse.json({
      ...result,
      fetch_meta: {
        raw_fetched: fetchResult.fetched,
        director_level: fetchResult.directorLevel,
        skipped_known: fetchResult.skippedKnown,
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
