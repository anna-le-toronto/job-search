import "server-only";
import type { ScanResult } from "../types";

/**
 * Generic / Workday / no-ATS brands.
 *
 * We intentionally do NOT scrape arbitrary career pages in v1.
 * This keeps the feature reliable and free of brittle HTML parsers.
 * Returns `manual_source_needed` so the UI shows a clean fallback
 * and the user can click through to the careers page themselves.
 */
export async function fetchGeneric(): Promise<ScanResult> {
  return {
    status: "manual_source_needed",
    error: "Manual source — open careers page to view roles.",
    postings: [],
  };
}

export async function fetchWorkday(): Promise<ScanResult> {
  // Workday tenants vary too much per-brand for a single scanner.
  // Placeholder for future per-brand configuration.
  return {
    status: "ats_unsupported",
    error: "Workday scanning not supported in v1.",
    postings: [],
  };
}
