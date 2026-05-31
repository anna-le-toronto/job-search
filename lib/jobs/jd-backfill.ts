import "server-only";
import { after } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { IncomingJob } from "@/lib/jobs/types";
import type { Decision } from "@/lib/supabase/types";
import { fetchLinkedInJob } from "@/lib/jobs/sources/linkedin";

/**
 * Decisions that warrant fetching a full JD after scoring.
 * Mirrors HISTORY_ELIGIBLE in ingest.ts — every "keep" tier should
 * have a readable JD available in the CachedJd block.
 */
const BACKFILL_DECISIONS: ReadonlySet<Decision> = new Set([
  "apply_now",
  "apply_week",
  "low_effort_rep",
  "verify_first",
]);

/**
 * If a cached description is at least this long we consider it good enough
 * and skip the backfill network round-trip.
 */
const JD_MIN_LENGTH = 1_500;

/**
 * Schedule a background JD fetch for a newly-scored job.
 *
 * Triggers only when:
 *   - The score decision is a "keep" tier
 *   - The best description we have so far (incoming or already in DB) is
 *     shorter than JD_MIN_LENGTH
 *
 * Runs via `after()` — fire-and-forget, does not block the ingest response.
 * Silent on errors — the user always has the original source_url as a fallback.
 */
export function scheduleJdBackfill(
  jobId: string,
  job: IncomingJob,
  existingDescLen: number
) {
  const decision = job.score?.decision;
  if (!decision || !BACKFILL_DECISIONS.has(decision)) return;

  const incomingDescLen =
    typeof job.raw_payload?.description === "string"
      ? (job.raw_payload.description as string).length
      : 0;

  // Already have a good description from the initial ingest — nothing to do.
  if (Math.max(incomingDescLen, existingDescLen) >= JD_MIN_LENGTH) return;

  const source = job.source ?? "indeed";
  const sourceUrl = job.source_url ?? null;
  if (!sourceUrl) return;

  after(async () => {
    try {
      const description = await fetchJdForSource(source, sourceUrl);
      if (!description || description.length < 500) return;

      const supabase = getSupabaseServer();

      // Merge into existing raw_payload so we don't clobber other keys.
      const { data: current } = await supabase
        .from("jobs")
        .select("raw_payload")
        .eq("id", jobId)
        .maybeSingle();

      const merged: Record<string, unknown> = {
        ...(current?.raw_payload ?? {}),
        description,
        _jd_backfilled_at: new Date().toISOString(),
        _jd_backfill_source: source,
      };

      await supabase.from("jobs").update({ raw_payload: merged }).eq("id", jobId);
    } catch {
      // Best effort — JD backfill is non-critical.
    }
  });
}

// ---------------------------------------------------------------------------
// Per-source fetchers
// ---------------------------------------------------------------------------

async function fetchJdForSource(
  source: string,
  sourceUrl: string
): Promise<string | null> {
  switch (source) {
    case "linkedin":
      return fetchLinkedInJd(sourceUrl);
    case "greenhouse":
      return fetchGreenhouseJd(sourceUrl);
    case "indeed":
      return fetchIndeedJd(sourceUrl);
    default:
      // Adzuna, Google Jobs, etc. — try a generic HTML/JSON-LD pass.
      return fetchGenericJd(sourceUrl);
  }
}

async function fetchLinkedInJd(url: string): Promise<string | null> {
  try {
    const job = await fetchLinkedInJob(url);
    const desc =
      typeof job?.raw_payload?.description === "string"
        ? (job.raw_payload.description as string)
        : null;
    return desc && desc.length >= 500 ? desc : null;
  } catch {
    return null;
  }
}

async function fetchGreenhouseJd(url: string): Promise<string | null> {
  // Matches both:
  //   job-boards.greenhouse.io/{board}/jobs/{id}
  //   boards.greenhouse.io/{board}/jobs/{id}
  const m = url.match(/greenhouse\.io\/([^/?#]+)\/jobs\/(\d+)/);
  if (!m) return null;
  const [, board, jobId] = m;

  try {
    const apiUrl = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs/${jobId}?content=true`;
    const res = await fetch(apiUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { content?: string };
    if (!data.content) return null;
    return stripHtml(data.content);
  } catch {
    return null;
  }
}

async function fetchIndeedJd(url: string): Promise<string | null> {
  try {
    // Extract jk from a direct viewjob or ca.indeed.com URL.
    let jk: string | null = null;
    try {
      jk = new URL(url).searchParams.get("jk");
    } catch {
      /* ignore */
    }

    // For to.indeed.com short URLs, follow the redirect chain once to get
    // the real viewjob URL and extract jk from there.
    if (!jk && url.includes("to.indeed.com")) {
      const r = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
      }).catch(() => null);
      const location = r?.headers.get("location") ?? "";
      try {
        jk = new URL(location).searchParams.get("jk");
      } catch {
        /* ignore */
      }
    }

    const fetchUrl = jk
      ? `https://www.indeed.com/viewjob?jk=${jk}`
      : url;

    const res = await fetch(fetchUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
          "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const html = await res.text();

    // Indeed embeds the JD in a <div id="jobDescriptionText"> element.
    const divMatch = html.match(
      /<div[^>]+id="jobDescriptionText"[^>]*>([\s\S]*?)<\/div>/
    );
    if (divMatch?.[1]) return stripHtml(divMatch[1]);

    // Fallback: JSON-LD JobPosting
    return extractJsonLdDescription(html);
  } catch {
    return null;
  }
}

async function fetchGenericJd(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
          "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    return extractJsonLdDescription(html);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Shared utilities
// ---------------------------------------------------------------------------

function extractJsonLdDescription(html: string): string | null {
  const re =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1]);
      const candidates: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
      const graph = (parsed as { "@graph"?: unknown[] })?.["@graph"];
      if (Array.isArray(graph)) candidates.push(...graph);
      for (const c of candidates) {
        if (
          c &&
          typeof c === "object" &&
          (c as { "@type"?: string })["@type"] === "JobPosting"
        ) {
          const desc = (c as { description?: string }).description;
          if (desc) return stripHtml(desc);
        }
      }
    } catch {
      /* skip malformed blocks */
    }
  }
  return null;
}

function stripHtml(html: string): string {
  if (!html) return "";
  return html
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
