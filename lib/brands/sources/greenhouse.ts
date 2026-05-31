import "server-only";
import type { BrandPosting, ScanResult } from "../types";
import { scoreRelevance } from "../relevance";

/**
 * Greenhouse Job Board API.
 *
 *   https://boards-api.greenhouse.io/v1/boards/<token>/jobs
 *
 * Public, no auth. Returns a flat list of jobs. We request the full
 * content so we can pull department + location metadata.
 */

const BASE = "https://boards-api.greenhouse.io/v1/boards";
const UA = "indeed-search-app (market-intel scan)";

interface GhJob {
  id: number;
  title: string;
  absolute_url: string;
  location?: { name?: string };
  departments?: Array<{ name: string }>;
  updated_at?: string;
  first_published?: string;
}

export async function fetchGreenhouse(boardToken: string): Promise<ScanResult> {
  if (!boardToken) {
    return { status: "manual_source_needed", error: "No atsToken configured", postings: [] };
  }
  const url = `${BASE}/${encodeURIComponent(boardToken)}/jobs?content=false`;
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": UA },
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        status: "failed",
        error: `Greenhouse HTTP ${res.status}`,
        postings: [],
      };
    }
    const data = (await res.json()) as { jobs?: GhJob[] };
    const jobs = data.jobs ?? [];
    const postings: BrandPosting[] = jobs.map((j) => {
      const department = j.departments?.[0]?.name ?? null;
      const location = j.location?.name ?? null;
      return {
        title: j.title,
        department,
        location,
        url: j.absolute_url,
        posted_at: j.first_published ?? j.updated_at ?? null,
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
