import "server-only";
import type { BrandPosting, ScanResult } from "../types";
import { scoreRelevance } from "../relevance";

/**
 * Ashby public job-board API.
 *
 *   https://api.ashbyhq.com/posting-api/job-board/<orgSlug>
 *
 * Public, no auth. Response shape: { jobs: [...] }.
 */

const BASE = "https://api.ashbyhq.com/posting-api/job-board";
const UA = "indeed-search-app (market-intel scan)";

interface AshbyJob {
  id: string;
  title: string;
  jobUrl?: string;
  applyUrl?: string;
  department?: string;
  team?: string;
  location?: string;
  publishedAt?: string;
}

export async function fetchAshby(orgSlug: string): Promise<ScanResult> {
  if (!orgSlug) {
    return { status: "manual_source_needed", error: "No atsToken configured", postings: [] };
  }
  const url = `${BASE}/${encodeURIComponent(orgSlug)}?includeCompensation=false`;
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": UA },
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        status: "failed",
        error: `Ashby HTTP ${res.status}`,
        postings: [],
      };
    }
    const data = (await res.json()) as { jobs?: AshbyJob[] };
    const jobs = data.jobs ?? [];
    const postings: BrandPosting[] = jobs.map((j) => {
      const department = j.department ?? j.team ?? null;
      const location = j.location ?? null;
      return {
        title: j.title,
        department,
        location,
        url: j.jobUrl ?? j.applyUrl ?? "",
        posted_at: j.publishedAt ?? null,
        relevance: scoreRelevance(j.title, { department, location }),
      };
    });
    return { status: "ok", postings };
  } catch (e) {
    return {
      status: "failed",
      error: e instanceof Error ? e.message : String(e),
      postings: [],
    };
  }
}
