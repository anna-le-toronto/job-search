/**
 * Hand-written DB types. Once you're running, regenerate with:
 *   npx supabase gen types typescript --project-id <ref> --schema public > lib/supabase/types.ts
 */

export type PipelineStatusValue =
  | "not_applied"
  | "applied"
  | "screening"
  | "interviewing"
  | "offer"
  | "rejected"
  | "passed";

export type Decision =
  | "apply_now"
  | "apply_week"
  | "low_effort_rep"
  | "verify_first"
  | "skip";

export type EffortLevel = "low" | "medium" | "high";
export type RoiLevel = "low" | "medium" | "high";

export interface JobRow {
  id: string;
  external_job_id: string | null;
  source: string;
  source_url: string | null;
  canonical_url: string | null;
  title: string;
  company: string;
  location: string | null;
  salary_text: string | null;
  posted_at: string | null;
  first_seen_at: string;
  last_seen_at: string;
  fingerprint: string;
  raw_payload: Record<string, unknown> | null;
  is_active: boolean;
}

export interface JobScoreRow {
  id: string;
  job_id: string;
  role_fit_score: number | null;
  company_score: number | null;
  blended_score: number | null;
  decision: Decision | null;
  effort_level: EffortLevel | null;
  roi_level: RoiLevel | null;
  rationale: Rationale | null;
  created_at: string;
}

/**
 * The shape we write into job_scores.rationale.
 * Keep this loose — it's JSONB so the schema can evolve without migration.
 */
export interface Rationale {
  why_fits?: string[];
  role_dimensions?: RubricDimension[];
  company_dimensions?: RubricDimension[];
  company_intel?: {
    industry?: string;
    scale?: string;
    leadership?: string;
    notes?: string[];
    tagline?: string;
    flags?: IntelFlag[];
    [k: string]: unknown;
  };
  hiring_manager?: {
    reports_to?: string;
    ceo_name?: string;
    linkedin_search_url?: string;
    dd_checklist?: string[];
  };
  credibility?: {
    tone?: "good" | "warn" | "bad";
    note?: string;
  };
  /** Short one-line reason written during bulk hard-filter skips. */
  skip_reason?: string;
}

export interface RubricDimension {
  name: string;
  weight_pct: number;
  score: number;
  note?: string;
}

export interface IntelFlag {
  tone: "green" | "yellow" | "red";
  text: string;
}

export interface PipelineStatusRow {
  id: string;
  job_id: string;
  status: PipelineStatusValue;
  notes: string | null;
  updated_at: string;
}

export interface RefreshRunRow {
  id: string;
  source: string;
  started_at: string;
  completed_at: string | null;
  status: "running" | "succeeded" | "failed";
  new_jobs_count: number;
  updated_jobs_count: number;
  duplicate_jobs_count: number;
  error_message: string | null;
}

/**
 * Joined view: jobs + latest score + pipeline status.
 * Matches public.jobs_dashboard in the SQL schema.
 */
export interface JobDashboardRow extends JobRow {
  role_fit_score: number | null;
  company_score: number | null;
  blended_score: number | null;
  decision: Decision | null;
  effort_level: EffortLevel | null;
  roi_level: RoiLevel | null;
  rationale: Rationale | null;
  scored_at: string | null;
  pipeline_status: PipelineStatusValue;
  pipeline_notes: string | null;
  pipeline_updated_at: string | null;
}
