import "server-only";
import type { IncomingJob } from "@/lib/jobs/types";
import { canonicalizeUrl } from "@/lib/jobs/fingerprint";

/**
 * Greenhouse Job Board ingest source.
 *
 * Many DTC / CPG / consumer-tech brands run their careers pages on
 * Greenhouse. Their Job Board API is public and unauthenticated:
 *
 *   https://boards-api.greenhouse.io/v1/boards/<token>/jobs?content=true
 *
 * We pass `content=true` to get full JD text — that feeds the archived
 * `raw_payload.description` cache that powers /archive/[id] and the
 * inline CachedJd block on scored cards.
 *
 * Caveats vs. Adzuna / LinkedIn / Indeed:
 * - There is no server-side title or geo filter, so we filter locally
 *   for Director+ and Toronto / remote-Canada / remote-NA.
 * - Location strings are free-form per company ("Remote", "New York, NY",
 *   "Toronto, ON", "Remote - United States", "EMEA Remote", etc.).
 *   We pattern-match and drop clearly non-NA postings before ingest
 *   so we don't waste scoring cycles on EMEA/APAC/EU roles.
 * - A role that a company also posts to LinkedIn / Indeed / Adzuna will
 *   come in via this source too. That's fine — the fingerprint layer
 *   will dedup on canonical URL, and any residual cross-source dupes
 *   get a "skip: duplicate of {source}" decision during scoring.
 */

const BASE = "https://boards-api.greenhouse.io/v1/boards";
const UA = "job-search-app (personal Saturday refresh)";

interface GhJob {
  id: number;
  title: string;
  absolute_url: string;
  location?: { name?: string } | null;
  departments?: Array<{ name?: string }>;
  offices?: Array<{ name?: string; location?: string }>;
  updated_at?: string;
  first_published?: string;
  content?: string;
}

interface GhResponse {
  jobs?: GhJob[];
}

export interface FetchGreenhouseOptions {
  /** Greenhouse board tokens (the `<token>` in boards-api URLs). */
  boards: string[];
  /** Filter results to Director / VP / Head / Chief titles. Default: true. */
  directorOnly?: boolean;
  /**
   * When true (default), drop postings whose location clearly isn't
   * Toronto / remote Canada / remote North America. Set false to ingest
   * everything (e.g. for one-off searches where you want to see EU roles).
   */
  targetGeoOnly?: boolean;
}

export interface FetchGreenhouseResult {
  /** Total raw jobs across all boards. */
  fetched: number;
  /** Count that passed the Director+ title filter. */
  directorLevel: number;
  /** Count that passed BOTH filters and made it into `jobs`. */
  inScope: number;
  jobs: IncomingJob[];
  /** Per-board counts for the refresh_runs `fetch_meta` block. */
  perBoard: Array<{
    board: string;
    fetched: number;
    kept: number;
    error?: string;
  }>;
  errors: Array<{ board: string; error: string }>;
}

export async function fetchGreenhouseJobs(
  opts: FetchGreenhouseOptions
): Promise<FetchGreenhouseResult> {
  const directorOnly = opts.directorOnly !== false;
  const targetGeoOnly = opts.targetGeoOnly !== false;

  const out: IncomingJob[] = [];
  const errors: FetchGreenhouseResult["errors"] = [];
  const perBoard: FetchGreenhouseResult["perBoard"] = [];
  let fetched = 0;
  let directorLevel = 0;
  let inScope = 0;
  const seen = new Set<string>(); // dedup by greenhouse job id across boards

  for (const rawToken of opts.boards) {
    const board = rawToken.trim();
    if (!board) continue;

    const url = `${BASE}/${encodeURIComponent(board)}/jobs?content=true`;
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": UA },
        cache: "no-store",
      });
      if (!res.ok) {
        errors.push({ board, error: `HTTP ${res.status}` });
        perBoard.push({ board, fetched: 0, kept: 0, error: `HTTP ${res.status}` });
        continue;
      }
      const data = (await res.json()) as GhResponse;
      const jobs = data.jobs ?? [];
      fetched += jobs.length;

      let kept = 0;
      for (const j of jobs) {
        if (!j.id || !j.title || !j.absolute_url) continue;
        const idKey = `${board}:${j.id}`;
        if (seen.has(idKey)) continue;
        seen.add(idKey);

        const title = j.title.trim();
        if (directorOnly && !isDirectorLevel(title)) continue;
        directorLevel++;

        const loc = extractLocation(j);
        if (targetGeoOnly && !isTargetGeo(loc)) continue;

        inScope++;
        kept++;
        out.push(toIncomingJob(j, board, loc));
      }

      perBoard.push({ board, fetched: jobs.length, kept });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      errors.push({ board, error: msg });
      perBoard.push({ board, fetched: 0, kept: 0, error: msg });
    }

    // Be polite — small gap between boards.
    await new Promise((r) => setTimeout(r, 150));
  }

  return { fetched, directorLevel, inScope, jobs: out, perBoard, errors };
}

/* -------------------------------------------------------------------------- */
/* Filters                                                                    */
/* -------------------------------------------------------------------------- */

/** Director / VP / Head of / Chief title heuristic. Mirrors adzuna.ts. */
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

/**
 * Accept Toronto / Ontario / Canada / remote-anywhere-NA. Reject obvious
 * EU / UK / APAC / LATAM postings. When the location is empty or ambiguous,
 * include it and let the scorer apply the real hard filter.
 */
function isTargetGeo(location: string | null): boolean {
  if (!location) return true; // unknown → include, scorer decides
  const s = location.toLowerCase();

  // Explicit non-NA regions — reject even if they say "remote".
  if (
    /\b(emea|apac|latam|eu remote|remote - eu|remote - emea|remote - apac|remote - uk|remote - india|united kingdom|london|berlin|paris|madrid|barcelona|lisbon|amsterdam|dublin|stockholm|copenhagen|helsinki|zurich|munich|milan|warsaw|prague|bangalore|mumbai|hyderabad|chennai|delhi|singapore|tokyo|osaka|seoul|sydney|melbourne|auckland|são paulo|sao paulo|mexico city)\b/.test(
      s
    )
  ) {
    return false;
  }

  // Positive matches.
  if (/\btoronto\b/.test(s)) return true;
  if (/\bontario\b/.test(s)) return true;
  if (/\bcanada\b/.test(s) || /\b(ca|on)\b/.test(s)) return true;
  if (/\banywhere\b/.test(s)) return true;
  if (/\bremote\b/.test(s)) return true; // generic remote — assume NA-ok
  if (/\bnorth america\b/.test(s)) return true;
  if (/\bunited states\b|\busa?\b|\bu\.s\.?\b/.test(s)) {
    // US-only non-remote cities will get caught by scorer's hard filter #2
    // but we include them so the scorer can make the call (and so true
    // "Remote - United States" postings don't slip through the `\bremote\b`
    // branch above).
    return true;
  }

  return false;
}

/* -------------------------------------------------------------------------- */
/* Mapping                                                                    */
/* -------------------------------------------------------------------------- */

function extractLocation(j: GhJob): string | null {
  const fromField = j.location?.name?.trim();
  if (fromField) return fromField;
  const fromOffice = j.offices?.[0]?.name?.trim() || j.offices?.[0]?.location?.trim();
  return fromOffice ?? null;
}

function toIncomingJob(
  j: GhJob,
  board: string,
  loc: string | null
): IncomingJob {
  const canonical = canonicalizeUrl(j.absolute_url) || j.absolute_url;
  const department = j.departments?.[0]?.name ?? null;
  return {
    source: "greenhouse",
    external_job_id: String(j.id),
    source_url: j.absolute_url,
    canonical_url: canonical,
    title: j.title.trim(),
    company: prettyBoardName(board),
    location: loc,
    salary_text: null, // Greenhouse doesn't expose structured comp
    posted_at: j.first_published ?? j.updated_at ?? null,
    raw_payload: {
      description: stripHtml(j.content ?? ""),
      department,
      board_token: board,
      _source_note: `Greenhouse board: ${board}`,
      _cached_at: new Date().toISOString(),
    },
  };
}

/**
 * Board tokens are often lowercase slugs (e.g. "liquiddeath",
 * "gtslivingfoods"). Pretty-print for the `company` column. The scorer
 * can override this; it's a sensible default when there's no better
 * signal in the payload.
 */
function prettyBoardName(token: string): string {
  return token
    .replace(/[-_]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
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
