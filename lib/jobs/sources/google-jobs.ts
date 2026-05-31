import "server-only";
import type { IncomingJob } from "@/lib/jobs/types";
import { canonicalizeUrl, computeFingerprint } from "@/lib/jobs/fingerprint";
import { getSupabaseServerOrNull } from "@/lib/supabase/server";

/**
 * SerpApi google_jobs ingest source.
 *
 * SerpApi proxies Google's Jobs search (the "Google for Jobs" box). It
 * aggregates across LinkedIn, Indeed, company pages, etc. — so it will
 * overlap with Adzuna and LinkedIn; the ingest pipeline fingerprints
 * canonical URLs so duplicates collapse naturally.
 *
 * Docs: https://serpapi.com/google-jobs-api
 * Auth: api_key query param
 * Free tier: 250 searches/month
 *
 * Caveats:
 * - `detected_extensions.posted_at` is a relative string ("2 days ago"),
 *   so we leave `posted_at` null rather than fake an absolute timestamp.
 * - Apply URL lives on `apply_options[0].link`. Fall back to `share_link`
 *   (a google.com/search URL) when no apply option is present.
 */

const ENDPOINT = "https://serpapi.com/search.json";
const UA = "job-search-app (personal Saturday refresh)";

export interface GoogleJobsQuery {
  /** Free-text search, e.g. "Director Ecommerce Toronto". */
  q: string;
  /** Google location, e.g. "Toronto, Ontario, Canada". Optional. */
  location?: string;
  /** Google UULE-encoded location; pass through if you have one. */
  uule?: string;
  /** Google language code, default "en". */
  hl?: string;
  /** Country code for Google, default "ca". */
  gl?: string;
  /** Freshness filter: "today" | "3days" | "week" | "month". */
  chips?: string;
}

interface SerpApiJobsResult {
  title?: string;
  company_name?: string;
  location?: string;
  via?: string;
  description?: string;
  job_id?: string;
  share_link?: string;
  apply_options?: Array<{ title?: string; link?: string }>;
  detected_extensions?: {
    posted_at?: string;
    schedule_type?: string;
    salary?: string;
  };
  extensions?: string[];
}

interface SerpApiResponse {
  jobs_results?: SerpApiJobsResult[];
  error?: string;
}

export interface FetchGoogleJobsOptions {
  queries: GoogleJobsQuery[];
  /**
   * If true (default), filter to Director / VP / Head / Chief titles.
   * Matches the adzuna source behavior.
   */
  directorOnly?: boolean;
}

export interface FetchGoogleJobsResult {
  fetched: number;
  directorLevel: number;
  /** How many director-level results matched a fingerprint already in `jobs`. */
  skippedKnown: number;
  jobs: IncomingJob[];
  errors: Array<{ query: string; error: string }>;
}

export async function fetchGoogleJobs(
  opts: FetchGoogleJobsOptions
): Promise<FetchGoogleJobsResult> {
  const apiKey = process.env.SERPAPI_KEY;
  if (!apiKey) {
    throw new Error("SerpApi not configured — set SERPAPI_KEY in env");
  }

  const out: IncomingJob[] = [];
  const errors: FetchGoogleJobsResult["errors"] = [];
  let fetched = 0;
  let directorLevel = 0;
  const seen = new Set<string>();

  for (const q of opts.queries) {
    const params = new URLSearchParams({
      engine: "google_jobs",
      q: q.q,
      api_key: apiKey,
      hl: q.hl ?? "en",
      gl: q.gl ?? "ca",
      ...(q.location ? { location: q.location } : {}),
      ...(q.uule ? { uule: q.uule } : {}),
      ...(q.chips ? { chips: q.chips } : {}),
    });
    const url = `${ENDPOINT}?${params.toString()}`;

    try {
      const res = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": UA },
      });
      if (!res.ok) {
        errors.push({ query: q.q, error: `HTTP ${res.status}` });
        continue;
      }
      const data = (await res.json()) as SerpApiResponse;
      if (data.error) {
        errors.push({ query: q.q, error: data.error });
        continue;
      }
      const results = data.jobs_results ?? [];
      fetched += results.length;

      for (const r of results) {
        if (!r.title || !r.company_name) continue;
        const applyUrl =
          r.apply_options?.find((o) => o.link)?.link ?? r.share_link ?? null;
        const dedupKey = r.job_id ?? applyUrl ?? `${r.title}|${r.company_name}`;
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);

        const title = r.title.trim();
        if (opts.directorOnly !== false && !isDirectorLevel(title)) continue;
        directorLevel++;

        out.push(toIncomingJob(r, dedupKey, applyUrl));
      }
    } catch (e) {
      errors.push({
        query: q.q,
        error: e instanceof Error ? e.message : String(e),
      });
    }

    // Be polite — SerpApi rate-limits per plan
    await new Promise((r) => setTimeout(r, 200));
  }

  // Add-only pass: drop any IncomingJob whose fingerprint is already in the
  // `jobs` table. Avoids ingestJobs() rewriting last_seen_at on known rows
  // and keeps the refresh_runs log honest about what was actually new.
  //
  // Best-effort: if Supabase isn't configured or the query fails, fall through
  // with all jobs — ingestJobs still fingerprint-dedupes on upsert.
  let fresh = out;
  let skippedKnown = 0;
  if (out.length > 0) {
    const supabase = getSupabaseServerOrNull();
    if (supabase) {
      const prints = out.map((j) => computeFingerprint(j).fingerprint);
      const { data, error } = await supabase
        .from("jobs")
        .select("fingerprint")
        .in("fingerprint", prints);
      if (!error && data) {
        const known = new Set(data.map((r) => r.fingerprint as string));
        fresh = out.filter(
          (j) => !known.has(computeFingerprint(j).fingerprint)
        );
        skippedKnown = out.length - fresh.length;
      }
    }
  }

  return { fetched, directorLevel, skippedKnown, jobs: fresh, errors };
}

function isDirectorLevel(title: string): boolean {
  const t = title.toLowerCase();
  if (
    /\b(assistant|associate|sr\.?\s*manager|senior\s*manager|coordinator|specialist|analyst|intern)\b/.test(
      t
    )
  ) {
    return false;
  }
  return (
    /\bdirector\b/.test(t) ||
    /\bvp\b/.test(t) ||
    /\bvice\s*president\b/.test(t) ||
    /\bhead\s*of\b/.test(t) ||
    /\bchief\b/.test(t)
  );
}

function toIncomingJob(
  r: SerpApiJobsResult,
  dedupKey: string,
  applyUrl: string | null
): IncomingJob {
  const canonical = applyUrl ? canonicalizeUrl(applyUrl) : "";
  return {
    source: "google-jobs",
    external_job_id: dedupKey,
    source_url: applyUrl,
    canonical_url: canonical || applyUrl,
    title: r.title!.trim(),
    company: r.company_name!.trim(),
    location: r.location ?? null,
    salary_text: r.detected_extensions?.salary ?? null,
    posted_at: null, // SerpApi returns relative strings only
    raw_payload: {
      description: r.description ?? "",
      via: r.via ?? null,
      schedule_type: r.detected_extensions?.schedule_type ?? null,
      posted_at_relative: r.detected_extensions?.posted_at ?? null,
      apply_options: r.apply_options ?? null,
      _source_note: "SerpApi google_jobs engine",
      _cached_at: new Date().toISOString(),
    },
  };
}
