import "server-only";
import { NextResponse } from "next/server";
import { ingestJobs } from "@/lib/jobs/ingest";
import { fetchAshbyJobs } from "@/lib/jobs/sources/ashby";
import { fetchGreenhouseJobs } from "@/lib/jobs/sources/greenhouse";
import { fetchGoogleJobs, type GoogleJobsQuery } from "@/lib/jobs/sources/google-jobs";

/**
 * GET /api/cron/weekly-refresh
 *
 * Vercel Cron job — runs every Saturday at 10:00 AM ET (15:00 UTC).
 * Configured in vercel.json.
 *
 * Pipeline:
 *   1. Ashby   — DTC / fintech / health companies on Ashby ATS
 *   2. Greenhouse — CPG / consumer brands on Greenhouse ATS
 *   3. Google Jobs — SerpAPI broad sweep for Director/VP roles
 *   4. Triggers — evaluate KPI rules and send advisor emails if thresholds hit
 *
 * Auth: Vercel injects Authorization: Bearer <CRON_SECRET> automatically.
 * CRON_SECRET is auto-set in the Vercel environment.
 */

export const runtime = "nodejs";
export const maxDuration = 300; // 5 min — cron jobs can run longer than regular routes

// ── Source configs (mirrors the individual refresh routes) ────────────────────

const ASHBY_ORGS = [
  "hiive",
  "wealthsimple",
  "koho",
  "eightsleep",
  "whoop",
  "hims-and-hers",
  "lemonade",
  "prime",
];

const GREENHOUSE_BOARDS = [
  "olipop",
  "ag1",
  "liquiddeath",
  "david",
  "bloom",
  "gtslivingfoods",
  "unrealsnacks",
  "seed",
];

const GOOGLE_QUERIES: GoogleJobsQuery[] = [
  { q: "Director Ecommerce", location: "Toronto, Ontario, Canada", chips: "month" },
  { q: "VP Marketing DTC", location: "Toronto, Ontario, Canada", chips: "month" },
  { q: "Director Growth Marketing", location: "Toronto, Ontario, Canada", chips: "month" },
  { q: "Head of Ecommerce", location: "Toronto, Ontario, Canada", chips: "month" },
  { q: "Senior Director Digital Marketing", location: "Canada", gl: "ca", chips: "month" },
  { q: "VP Ecommerce", location: "Canada", gl: "ca", chips: "month" },
  { q: "VP Digital Commerce remote", gl: "us", chips: "month" },
  { q: "Director Ecommerce remote Canada", gl: "us", chips: "month" },
  { q: "Director Performance Marketing DTC remote", gl: "us", chips: "month" },
  { q: "Head of Growth DTC remote", gl: "us", chips: "month" },
  { q: "VP Growth consumer brand remote", gl: "us", chips: "month" },
  { q: "Director Digital Marketing health wellness remote", gl: "us", chips: "month" },
  { q: "Director Ecommerce CPG remote North America", gl: "us", chips: "month" },
  { q: "VP Ecommerce DTC remote North America", gl: "us", chips: "month" },
];

// ── Result types ──────────────────────────────────────────────────────────────

interface SourceResult {
  source: string;
  fetched: number;
  new: number;
  updated: number;
  duplicates: number;
  errors: string[];
  skipped?: boolean;
  skipReason?: string;
}

// ── Trigger caller (internal fetch to avoid duplicating evaluation logic) ─────

async function runTriggers(baseUrl: string, secret: string): Promise<Record<string, unknown>> {
  try {
    const res = await fetch(`${baseUrl}/api/triggers/evaluate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ dryRun: false }),
    });
    if (!res.ok) {
      const txt = await res.text();
      return { error: `HTTP ${res.status}: ${txt.slice(0, 200)}` };
    }
    return await res.json();
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

// ── Cron handler ──────────────────────────────────────────────────────────────

export async function GET(req: Request) {
  // Vercel cron auth: CRON_SECRET is injected automatically by Vercel.
  // In local dev there's no secret, so skip the check when it's unset.
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (token !== cronSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const started = Date.now();
  const results: SourceResult[] = [];

  // 1. Ashby
  try {
    const ashby = await fetchAshbyJobs({
      orgs: ASHBY_ORGS,
      directorOnly: true,
      targetGeoOnly: true,
    });
    if (ashby.jobs.length > 0) {
      const ingested = await ingestJobs(ashby.jobs, { source: "ashby" });
      results.push({
        source: "ashby",
        fetched: ashby.fetched,
        new: ingested.new,
        updated: ingested.updated,
        duplicates: ingested.duplicates,
        errors: ashby.errors.map((e) => `${e.org}: ${e.error}`),
      });
    } else {
      results.push({
        source: "ashby",
        fetched: ashby.fetched,
        new: 0,
        updated: 0,
        duplicates: 0,
        errors: ashby.errors.map((e) => `${e.org}: ${e.error}`),
      });
    }
  } catch (e) {
    results.push({ source: "ashby", fetched: 0, new: 0, updated: 0, duplicates: 0, errors: [String(e)] });
  }

  // 2. Greenhouse
  try {
    const gh = await fetchGreenhouseJobs({
      boards: GREENHOUSE_BOARDS,
      directorOnly: true,
      targetGeoOnly: true,
    });
    if (gh.jobs.length > 0) {
      const ingested = await ingestJobs(gh.jobs, { source: "greenhouse" });
      results.push({
        source: "greenhouse",
        fetched: gh.fetched,
        new: ingested.new,
        updated: ingested.updated,
        duplicates: ingested.duplicates,
        errors: gh.errors.map((e) => `${e.board}: ${e.error}`),
      });
    } else {
      results.push({
        source: "greenhouse",
        fetched: gh.fetched,
        new: 0,
        updated: 0,
        duplicates: 0,
        errors: gh.errors.map((e) => `${e.board}: ${e.error}`),
      });
    }
  } catch (e) {
    results.push({ source: "greenhouse", fetched: 0, new: 0, updated: 0, duplicates: 0, errors: [String(e)] });
  }

  // 3. Google Jobs (SerpAPI)
  if (!process.env.SERPAPI_KEY) {
    results.push({
      source: "google-jobs",
      fetched: 0,
      new: 0,
      updated: 0,
      duplicates: 0,
      errors: [],
      skipped: true,
      skipReason: "SERPAPI_KEY not set",
    });
  } else {
    try {
      const gj = await fetchGoogleJobs({ queries: GOOGLE_QUERIES, directorOnly: true });
      if (gj.jobs.length > 0) {
        const ingested = await ingestJobs(gj.jobs, { source: "google-jobs" });
        results.push({
          source: "google-jobs",
          fetched: gj.fetched,
          new: ingested.new,
          updated: ingested.updated,
          duplicates: ingested.duplicates,
          errors: (gj.errors ?? []).map((e) => `${e.query}: ${e.error}`),
        });
      } else {
        results.push({
          source: "google-jobs",
          fetched: gj.fetched,
          new: 0,
          updated: 0,
          duplicates: 0,
          errors: (gj.errors ?? []).map((e) => `${e.query}: ${e.error}`),
        });
      }
    } catch (e) {
      results.push({ source: "google-jobs", fetched: 0, new: 0, updated: 0, duplicates: 0, errors: [String(e)] });
    }
  }

  // 4. Trigger evaluation — runs AFTER all ingestion so new jobs are visible
  const baseUrl =
    process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const refreshSecret = process.env.REFRESH_API_SECRET ?? "";
  const triggerResult = await runTriggers(baseUrl, refreshSecret);

  const elapsed = Date.now() - started;
  const totalNew = results.reduce((s, r) => s + r.new, 0);
  const totalFetched = results.reduce((s, r) => s + r.fetched, 0);

  return NextResponse.json({
    ok: true,
    ran_at: new Date().toISOString(),
    elapsed_ms: elapsed,
    summary: {
      total_fetched: totalFetched,
      total_new: totalNew,
      total_updated: results.reduce((s, r) => s + r.updated, 0),
      total_duplicates: results.reduce((s, r) => s + r.duplicates, 0),
    },
    sources: results,
    triggers: triggerResult,
  });
}
