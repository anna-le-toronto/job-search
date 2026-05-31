import "server-only";
import {
  getSupabaseServer,
  getSupabaseServerOrNull,
} from "@/lib/supabase/server";
import type {
  JobDashboardRow,
  PipelineStatusValue,
} from "@/lib/supabase/types";

/**
 * All dashboard reads live here. Keep components free of Supabase plumbing.
 * Reads degrade to empty when Supabase isn't configured, so the empty state
 * renders rather than 500-ing on first boot.
 */

export async function fetchDashboardJobs(): Promise<JobDashboardRow[]> {
  const supabase = getSupabaseServerOrNull();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("jobs_dashboard")
    .select("*")
    .order("blended_score", { ascending: false, nullsFirst: false })
    .order("last_seen_at", { ascending: false });
  if (error) {
    console.error(`fetchDashboardJobs failed: ${error.message}`);
    return [];
  }
  return (data ?? []) as JobDashboardRow[];
}

export async function fetchHistoryJobs(): Promise<JobDashboardRow[]> {
  // "History" = every non-skip scored job we've ever seen, across refreshes.
  const supabase = getSupabaseServerOrNull();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("jobs_dashboard")
    .select("*")
    .not("decision", "eq", "skip")
    .not("decision", "is", null)
    .order("last_seen_at", { ascending: false });
  if (error) {
    console.error(`fetchHistoryJobs failed: ${error.message}`);
    return [];
  }
  return (data ?? []) as JobDashboardRow[];
}

/**
 * "New this week" = first_seen_at within the last 7 days.
 * Uses the caller's clock; the view stores UTC.
 */
export async function fetchNewThisWeek(): Promise<JobDashboardRow[]> {
  const supabase = getSupabaseServerOrNull();
  if (!supabase) return [];
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("jobs_dashboard")
    .select("*")
    .gte("first_seen_at", since)
    .order("blended_score", { ascending: false, nullsFirst: false });
  if (error) {
    console.error(`fetchNewThisWeek failed: ${error.message}`);
    return [];
  }
  return (data ?? []) as JobDashboardRow[];
}

/** Writes always require a live Supabase — never silently no-op. */
export async function setPipelineStatus(
  jobId: string,
  status: PipelineStatusValue,
  notes?: string | null
): Promise<void> {
  const supabase = getSupabaseServer();
  const { error } = await supabase
    .from("pipeline_status")
    .upsert(
      {
        job_id: jobId,
        status,
        notes: notes ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "job_id" }
    );
  if (error) throw new Error(`setPipelineStatus failed: ${error.message}`);
}

export async function fetchLatestRefreshRun() {
  const supabase = getSupabaseServerOrNull();
  if (!supabase) return null;
  const { data } = await supabase
    .from("refresh_runs")
    .select("*")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}
