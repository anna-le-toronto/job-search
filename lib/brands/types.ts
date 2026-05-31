/**
 * Brand-level market intelligence types.
 *
 * Brand   = one tracked CPG company.
 * Posting = a live job on that brand's careers page.
 * Snapshot = result of one scan attempt; append-only history.
 */

export type AtsProvider =
  | "greenhouse"
  | "lever"
  | "ashby"
  | "workday"
  | "generic"
  | null;

export type ScanStatus =
  | "ok"
  | "failed"
  | "ats_unsupported"
  | "manual_source_needed";

export type StatusLabel =
  | "Growing"
  | "Active"
  | "Mixed"
  | "Quiet"
  | "No data";

/** Seed config — source of truth in code. */
export interface BrandSeed {
  slug: string;
  name: string;
  category: string;
  careersUrl?: string;
  atsProvider?: AtsProvider;
  /** Board token (greenhouse) or company slug (lever/ashby). */
  atsToken?: string;
  watchlist?: boolean;
  notes?: string;
}

/** DB row — mirrors the `brands` table. */
export interface BrandRow {
  id: string;
  slug: string;
  name: string;
  category: string | null;
  careers_url: string | null;
  ats_provider: AtsProvider;
  ats_token: string | null;
  watchlist: boolean;
  notes: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

/** A job posting captured during a scan. Intentionally light. */
export interface BrandPosting {
  title: string;
  department?: string | null;
  location?: string | null;
  url: string;
  posted_at?: string | null;
  /** 0–100, relevance to the user's target roles. */
  relevance: number;
}

export interface BrandSnapshotRow {
  id: string;
  brand_id: string;
  scanned_at: string;
  scan_status: ScanStatus;
  scan_error: string | null;
  total_postings: number;
  relevant_postings: number;
  hiring_momentum: number | null;
  relevance_score: number | null;
  freshness_score: number | null;
  postings: {
    relevant: BrandPosting[];
    other: BrandPosting[];
  } | null;
}

/** Joined view row consumed by the dashboard. */
export interface BrandDashboardRow {
  brand_id: string;
  slug: string;
  name: string;
  category: string | null;
  careers_url: string | null;
  ats_provider: AtsProvider;
  ats_token: string | null;
  watchlist: boolean;
  notes: string | null;
  active: boolean;

  last_scanned_at: string | null;
  scan_status: ScanStatus | null;
  scan_error: string | null;

  total_postings: number;
  relevant_postings: number;
  hiring_momentum: number | null;
  relevance_score: number | null;
  freshness_score: number | null;
  postings: BrandSnapshotRow["postings"] | null;

  prev_scanned_at: string | null;
  prev_total_postings: number;
  prev_relevant_postings: number;
  delta_total: number;
  delta_relevant: number;
}

/** Shape returned by each source fetcher. */
export interface ScanResult {
  status: ScanStatus;
  error?: string;
  postings: BrandPosting[];
}
