import "server-only";
import type { IncomingJob } from "@/lib/jobs/types";
import { canonicalizeUrl } from "@/lib/jobs/fingerprint";

/**
 * Adzuna ingest source.
 *
 * Adzuna is a legitimate job aggregator with a public JSON API. It crawls
 * thousands of sources (Greenhouse, Lever, Ashby, Workday, company career
 * pages, and also Indeed/LinkedIn). We use it as our "everything else"
 * source for weekly refreshes.
 *
 * Docs: https://developer.adzuna.com/
 * Auth: app_id + app_key as query params
 * Free tier: 1,000 calls/month (we use ~20/month)
 *
 * Caveats:
 * - `redirect_url` goes to Adzuna's own detail page, not the actual source
 *   site. Users click through one extra hop.
 * - `what` is fuzzy — a query for "Director Ecommerce" returns junior
 *   roles too. We filter client-side for Director+ titles.
 * - Adzuna will return some roles that are also on Indeed/LinkedIn. The
 *   ingest dedup doesn't merge them (different canonical URLs); scoring
 *   handles those via the "skip: duplicate of {source}" pattern.
 */

const BASE = "https://api.adzuna.com/v1/api/jobs";
const UA = "indeed-search-app (personal Saturday refresh)";

export interface AdzunaQuery {
  what: string;
  where?: string;
  country?: "ca" | "us" | "gb";
  results_per_page?: number;
  page?: number;
  max_days_old?: number;
}

interface AdzunaJob {
  id?: string | number;
  title?: string;
  description?: string;
  redirect_url?: string;
  created?: string;
  company?: { display_name?: string };
  location?: { display_name?: string; area?: string[] };
  salary_min?: number | null;
  salary_max?: number | null;
  contract_time?: string | null;
  contract_type?: string | null;
  category?: { label?: string; tag?: string };
}

interface AdzunaResponse {
  count?: number;
  results?: AdzunaJob[];
}

export interface FetchAdzunaOptions {
  queries: AdzunaQuery[];
  /**
   * If true (default), filter results to titles containing Director / VP /
   * Head of / Chief. Adzuna's fuzzy matching returns junior roles too.
   */
  directorOnly?: boolean;
}

export interface FetchAdzunaResult {
  fetched: number;          // total raw results from Adzuna
  directorLevel: number;    // how many passed the Director+ filter
  jobs: IncomingJob[];
  errors: Array<{ query: string; error: string }>;
}

export async function fetchAdzunaJobs(
  opts: FetchAdzunaOptions
): Promise<FetchAdzunaResult> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) {
    throw new Error(
      "Adzuna not configured — set ADZUNA_APP_ID and ADZUNA_APP_KEY in env"
    );
  }

  const out: IncomingJob[] = [];
  const errors: FetchAdzunaResult["errors"] = [];
  let fetched = 0;
  let directorLevel = 0;
  const seen = new Set<string>(); // local dedup by id across queries

  for (const q of opts.queries) {
    const country = q.country ?? "ca";
    const page = q.page ?? 1;
    const params = new URLSearchParams({
      app_id: appId,
      app_key: appKey,
      results_per_page: String(q.results_per_page ?? 20),
      what: q.what,
      ...(q.where ? { where: q.where } : {}),
      ...(q.max_days_old ? { max_days_old: String(q.max_days_old) } : {}),
    });
    const url = `${BASE}/${country}/search/${page}?${params.toString()}`;

    try {
      const res = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": UA },
      });
      if (!res.ok) {
        errors.push({
          query: `${q.what} / ${q.where ?? ""}`,
          error: `HTTP ${res.status}`,
        });
        continue;
      }
      const data = (await res.json()) as AdzunaResponse;
      const results = data.results ?? [];
      fetched += results.length;

      for (const r of results) {
        if (!r.id || !r.title || !r.company?.display_name) continue;
        const id = String(r.id);
        if (seen.has(id)) continue;
        seen.add(id);

        const title = r.title.trim();
        if (opts.directorOnly !== false && !isDirectorLevel(title)) continue;
        directorLevel++;

        out.push(toIncomingJob(r, id));
      }
    } catch (e) {
      errors.push({
        query: `${q.what} / ${q.where ?? ""}`,
        error: e instanceof Error ? e.message : String(e),
      });
    }

    // Be polite — small gap between queries
    await new Promise((r) => setTimeout(r, 200));
  }

  return { fetched, directorLevel, jobs: out, errors };
}

/** Director / VP / Head of / Chief title heuristic. */
function isDirectorLevel(title: string): boolean {
  const t = title.toLowerCase();
  // Reject obvious sub-Director roles even when title mentions Director.
  if (/\b(assistant|associate|sr\.?\s*manager|senior\s*manager|coordinator|specialist|analyst|intern)\b/.test(t)) {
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

function toIncomingJob(r: AdzunaJob, id: string): IncomingJob {
  const salary = formatSalary(r.salary_min, r.salary_max);
  const loc = r.location?.display_name ?? null;
  // Strip UTM params so fingerprints are stable across ingests and scoring
  // POSTs that roundtrip through /api/refresh without a canonical_url set.
  const canonical = r.redirect_url ? canonicalizeUrl(r.redirect_url) : "";

  return {
    source: "adzuna",
    external_job_id: id,
    source_url: r.redirect_url ?? null,
    canonical_url: canonical || (r.redirect_url ?? null),
    title: r.title!.trim(),
    company: r.company!.display_name!.trim(),
    location: loc,
    salary_text: salary,
    posted_at: r.created ?? null,
    raw_payload: {
      description: stripHtml(r.description ?? ""),
      contract_time: r.contract_time ?? null,
      contract_type: r.contract_type ?? null,
      category: r.category?.label ?? null,
      _source_note: "Adzuna API (aggregated job board)",
      _cached_at: new Date().toISOString(),
    },
  };
}

function formatSalary(
  min: number | null | undefined,
  max: number | null | undefined
): string | null {
  if (min == null && max == null) return null;
  if (min != null && max != null && min === max) {
    return `~${formatMoney(min)}`;
  }
  if (min != null && max != null) {
    return `${formatMoney(min)}–${formatMoney(max)}`;
  }
  return formatMoney((min ?? max)!);
}

function formatMoney(n: number): string {
  if (n >= 1000) return `$${Math.round(n / 1000)}K`;
  return `$${Math.round(n)}`;
}

function stripHtml(s: string): string {
  if (!s) return "";
  return s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
    .replace(/<\/li>\s*<li[^>]*>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<\/?[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
