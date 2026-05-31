import { NextResponse } from "next/server";
import { ingestJobs } from "@/lib/jobs/ingest";
import { fetchGreenhouseJobs } from "@/lib/jobs/sources/greenhouse";

/**
 * POST /api/refresh/greenhouse
 *
 * Saturday Greenhouse pass. Hits the public Greenhouse Job Board API for
 * a curated list of consumer-brand board tokens, filters to Director+
 * titles and target geography (Toronto / Canada / remote NA), normalizes
 * to IncomingJob, and runs through the standard ingest pipeline. Dedup
 * against Indeed / LinkedIn / Adzuna rows happens automatically via
 * canonical-URL fingerprinting.
 *
 * Auth: Bearer token matching REFRESH_API_SECRET.
 *
 * Body (optional):
 *   {
 *     boards?: string[],       // override the default board list
 *     directorOnly?: boolean,  // default true
 *     targetGeoOnly?: boolean  // default true
 *   }
 *
 * Default board list mirrors the verified Greenhouse tokens in the
 * market-intel / cpg-company-research seed (consumer CPG/DTC brands).
 * Expand freely — each board is cheap (one unauthenticated GET).
 */
export const runtime = "nodejs";
export const maxDuration = 60;

const DEFAULT_BOARDS: string[] = [
  "olipop",
  "ag1",
  "liquiddeath",
  "david",
  "bloom",
  "gtslivingfoods",
  "unrealsnacks",
  "seed",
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

  let body: {
    boards?: string[];
    directorOnly?: boolean;
    targetGeoOnly?: boolean;
  } = {};
  try {
    const text = await req.text();
    if (text.trim().length > 0) body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const boards =
    Array.isArray(body.boards) && body.boards.length > 0
      ? body.boards
      : DEFAULT_BOARDS;
  const directorOnly = body.directorOnly !== false;
  const targetGeoOnly = body.targetGeoOnly !== false;

  let fetchResult;
  try {
    fetchResult = await fetchGreenhouseJobs({
      boards,
      directorOnly,
      targetGeoOnly,
    });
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
    per_board: fetchResult.perBoard,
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
    const result = await ingestJobs(fetchResult.jobs, { source: "greenhouse" });
    return NextResponse.json({ ...result, fetch_meta: fetchMeta });
  } catch (e) {
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : String(e),
        fetch_meta: fetchMeta,
      },
      { status: 500 }
    );
  }
}
