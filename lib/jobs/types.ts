import type {
  Decision,
  EffortLevel,
  Rationale,
  RoiLevel,
} from "@/lib/supabase/types";

/**
 * Shape that /api/refresh accepts from any caller (Claude Code, scraper, etc).
 * Intentionally loose — the ingest pipeline fingerprints + dedupes regardless
 * of what upstream produced.
 */
export interface IncomingJob {
  // Identity
  external_job_id?: string | null;
  source?: string;              // defaults to 'indeed'
  source_url?: string | null;   // raw apply URL from listing
  canonical_url?: string | null; // pre-canonicalized if caller already did it

  // Core fields
  title: string;
  company: string;
  location?: string | null;
  salary_text?: string | null;
  posted_at?: string | null;    // ISO string

  // Raw response from source (Indeed JSON, scrape blob, etc.)
  raw_payload?: Record<string, unknown> | null;

  // Optional scoring computed upstream. If provided, a job_scores row is written.
  score?: {
    role_fit_score?: number;
    company_score?: number;
    blended_score?: number;
    decision?: Decision;
    effort_level?: EffortLevel;
    roi_level?: RoiLevel;
    rationale?: Rationale;
  };
}

export interface IngestResult {
  run_id: string;
  new: number;
  updated: number;
  duplicates: number;
  total: number;
  jobs: Array<{
    fingerprint: string;
    job_id: string;
    status: "new" | "updated" | "duplicate";
  }>;
}
