import "server-only";
import type { BrandPosting, ScanResult } from "../types";
import { scoreRelevance } from "../relevance";

/**
 * Lever Postings API.
 *
 *   https://api.lever.co/v0/postings/<company>?mode=json
 *
 * Public, no auth.
 */

const BASE = "https://api.lever.co/v0/postings";
const UA = "indeed-search-app (market-intel scan)";

interface LeverJob {
  id: string;
  text: string;
  hostedUrl?: string;
  applyUrl?: string;
  categories?: {
    team?: string;
    department?: string;
    location?: string;
    commitment?: string;
  };
  createdAt?: number;
}

export async function fetchLever(company: string): Promise<ScanResult> {
  if (!company) {
    return { status: "manual_source_needed", error: "No atsToken configured", postings: [] };
  }
  const url = `${BASE}/${encodeURIComponent(company)}?mode=json`;
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": UA },
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        status: "failed",
        error: `Lever HTTP ${res.status}`,
        postings: [],
      };
    }
    const jobs = (await res.json()) as LeverJob[];
    const postings: BrandPosting[] = (jobs ?? []).map((j) => {
      const department = j.categories?.department ?? j.categories?.team ?? null;
      const location = j.categories?.location ?? null;
      return {
        title: j.text,
        department,
        location,
        url: j.hostedUrl ?? j.applyUrl ?? "",
        posted_at: j.createdAt ? new Date(j.createdAt).toISOString() : null,
        relevance: scoreRelevance(j.text, { department, location }),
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
