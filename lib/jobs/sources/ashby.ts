import "server-only";
import type { IncomingJob } from "@/lib/jobs/types";
import { canonicalizeUrl } from "@/lib/jobs/fingerprint";

/**
 * Ashby public job-board ingest source.
 *
 * Many VC-backed DTC / consumer-tech / fintech companies run on Ashby.
 * The public job-board API is unauthenticated:
 *
 *   https://api.ashbyhq.com/posting-api/job-board/<orgSlug>?includeCompensation=true
 *
 * Returns jobs with full descriptionHtml, location, remote flag, and
 * optional compensation breakdown — richer than Greenhouse for our purposes.
 *
 * We strip descriptionHtml to plain text for `raw_payload.description`
 * so the advisor / archive pages can read it without parsing HTML.
 */

const BASE = "https://api.ashbyhq.com/posting-api/job-board";
const UA = "job-search-app (personal Saturday refresh)";

// ── API shape ─────────────────────────────────────────────────────────────────

interface AshbyCompensation {
  summaryComponents?: Array<{
    label?: string;
    value?: string;
    currencyCode?: string;
  }>;
}

interface AshbyJob {
  id: string;
  title: string;
  department?: string;
  team?: string;
  employmentType?: string;
  location?: string;
  secondaryLocations?: Array<{ location?: string }>;
  publishedAt?: string;
  isListed?: boolean;
  isRemote?: boolean;
  workplaceType?: string;
  address?: {
    postalAddress?: {
      addressLocality?: string;
      addressRegion?: string;
      addressCountry?: string;
    };
  };
  jobUrl?: string;
  applyUrl?: string;
  descriptionHtml?: string;
  descriptionPlain?: string;
  compensation?: AshbyCompensation;
}

interface AshbyJobBoardResponse {
  jobs?: AshbyJob[];
}

// ── Public types ──────────────────────────────────────────────────────────────

export interface FetchAshbyOptions {
  /** Ashby org slugs (the `<orgSlug>` in jobs.ashbyhq.com/<orgSlug>/<id>) */
  orgs: string[];
  /** Filter to Director / VP / Head / Chief titles. Default: true. */
  directorOnly?: boolean;
  /**
   * When true (default), drop postings that are clearly not
   * Toronto / remote Canada / remote North America.
   */
  targetGeoOnly?: boolean;
}

export interface FetchAshbyResult {
  fetched: number;
  directorLevel: number;
  inScope: number;
  jobs: IncomingJob[];
  perOrg: Array<{ org: string; fetched: number; kept: number; error?: string }>;
  errors: Array<{ org: string; error: string }>;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function stripHtml(html: string): string {
  return html
    .replace(/<\/?(p|li|br|h[1-6]|div|tr|td)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isDirectorLevel(title: string): boolean {
  const t = title.toLowerCase();
  if (/\b(assistant|associate|sr\.?\s*manager|senior\s*manager|coordinator|specialist|analyst|intern)\b/.test(t)) return false;
  return (
    /\bdirector\b/.test(t) ||
    /\bvp\b/.test(t) ||
    /\bvice\s*president\b/.test(t) ||
    /\bhead\s*of\b/.test(t) ||
    /\bchief\b/.test(t)
  );
}

/**
 * Returns true when a location string plausibly matches our target geography:
 * Toronto, Canada broadly, remote (North America / US / Canada or unqualified).
 * Returns false for clearly EMEA / APAC / Latin America locations.
 */
function isTargetGeo(job: AshbyJob): boolean {
  if (job.isRemote) {
    const loc = (job.location ?? "").toLowerCase();
    // Exclude explicitly non-NA remote roles
    if (/\b(europe|emea|uk|germany|france|australia|apac|latin|brazil|mexico)\b/.test(loc)) return false;
    return true;
  }
  const addr = job.address?.postalAddress;
  const country = (addr?.addressCountry ?? "").toLowerCase();
  const region = (addr?.addressRegion ?? "").toLowerCase();
  const locality = (addr?.addressLocality ?? "").toLowerCase();
  const loc = (job.location ?? "").toLowerCase();
  const all = `${country} ${region} ${locality} ${loc}`;

  if (/\b(canada|ontario|toronto|british columbia|alberta|quebec)\b/.test(all)) return true;
  if (/\b(united states|usa|new york|california|texas|florida|illinois)\b/.test(all)) return true;
  if (/remote/.test(all)) return true;
  return false;
}

function buildSalaryText(compensation?: AshbyCompensation): string | null {
  if (!compensation?.summaryComponents?.length) return null;
  return compensation.summaryComponents
    .filter((c) => c.label && c.value)
    .map((c) => `${c.label}: ${c.value}${c.currencyCode ? " " + c.currencyCode : ""}`)
    .join(" · ") || null;
}

// ── Org slug → display name map ───────────────────────────────────────────────

const ORG_DISPLAY_NAMES: Record<string, string> = {
  "hims-and-hers":  "Hims & Hers",
  "hiive":          "Hiive",
  "eightsleep":     "Eight Sleep",
  "wealthsimple":   "Wealthsimple",
  "koho":           "KOHO",
  "lemonade":       "Lemonade",
  "whoop":          "WHOOP",
  "prime":          "Prime Financial Technologies",
  "eight-sleep":    "Eight Sleep",
};

function displayName(org: string): string {
  return ORG_DISPLAY_NAMES[org] ?? org
    .split(/[-_]/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

// ── Fetcher ───────────────────────────────────────────────────────────────────

export async function fetchAshbyJobs(opts: FetchAshbyOptions): Promise<FetchAshbyResult> {
  const directorOnly = opts.directorOnly !== false;
  const targetGeoOnly = opts.targetGeoOnly !== false;

  const allJobs: IncomingJob[] = [];
  const perOrg: FetchAshbyResult["perOrg"] = [];
  const errors: FetchAshbyResult["errors"] = [];
  let fetched = 0;
  let directorLevel = 0;
  let inScope = 0;

  for (const org of opts.orgs) {
    const url = `${BASE}/${encodeURIComponent(org)}?includeCompensation=true`;
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": UA },
        next: { revalidate: 0 },
      });
      if (!res.ok) {
        const err = `HTTP ${res.status}`;
        errors.push({ org, error: err });
        perOrg.push({ org, fetched: 0, kept: 0, error: err });
        continue;
      }
      const data = (await res.json()) as AshbyJobBoardResponse;
      const jobs = (data.jobs ?? []).filter((j) => j.isListed !== false);
      fetched += jobs.length;

      let kept = 0;
      for (const j of jobs) {
        if (!j.title) continue;
        if (directorOnly && !isDirectorLevel(j.title)) continue;
        directorLevel++;
        if (targetGeoOnly && !isTargetGeo(j)) continue;
        inScope++;
        kept++;

        const jobUrl = j.jobUrl ?? j.applyUrl ?? null;
        const canonical = jobUrl ? canonicalizeUrl(jobUrl) : null;
        const description = j.descriptionPlain
          ? j.descriptionPlain.trim()
          : j.descriptionHtml
          ? stripHtml(j.descriptionHtml)
          : "";
        const salaryText = buildSalaryText(j.compensation);
        const addr = j.address?.postalAddress;
        const locationStr =
          j.location ??
          [addr?.addressLocality, addr?.addressRegion, addr?.addressCountry]
            .filter(Boolean)
            .join(", ") ??
          null;

        allJobs.push({
          source: "ashby",
          external_job_id: `${org}-${j.id}`,
          source_url: jobUrl,
          canonical_url: canonical ?? jobUrl,
          title: j.title.trim(),
          company: displayName(org),
          location: locationStr,
          salary_text: salaryText,
          posted_at: j.publishedAt ? new Date(j.publishedAt).toISOString() : null,
          raw_payload: {
            description,
            department: j.department ?? j.team ?? null,
            employment_type: j.employmentType ?? null,
            is_remote: j.isRemote ?? false,
            workplace_type: j.workplaceType ?? null,
            ashby_job_id: j.id,
            ashby_org: org,
            _cached_at: new Date().toISOString(),
          },
        });
      }
      perOrg.push({ org, fetched: jobs.length, kept });
    } catch (e) {
      const err = e instanceof Error ? e.message : String(e);
      errors.push({ org, error: err });
      perOrg.push({ org, fetched: 0, kept: 0, error: err });
    }

    // Polite rate limiting
    await new Promise((r) => setTimeout(r, 150));
  }

  return { fetched, directorLevel, inScope, jobs: allJobs, perOrg, errors };
}
