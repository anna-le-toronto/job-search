import { getSupabaseServerOrNull } from "@/lib/supabase/server";
import { AdvisorsPanel } from "@/components/advisors/AdvisorsPanel";
import type { JobDashboardRow } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Advisors — job-search-app",
  description: "AI-powered advisory tools for evaluating and learning from job postings.",
};

async function fetchAdvisorJobs(): Promise<JobDashboardRow[]> {
  const supabase = getSupabaseServerOrNull();
  if (!supabase) return [];

  // Include all scored non-rejected jobs — user decides which to analyze.
  // Exclude hard-filter rejects (decision=skip, no role_fit_score, no company_score)
  // since they have no descriptions worth reading.
  const { data, error } = await supabase
    .from("jobs_dashboard")
    .select("*")
    .not("decision", "is", null)
    .or("role_fit_score.not.is.null,company_score.not.is.null,decision.neq.skip")
    .order("blended_score", { ascending: false, nullsFirst: false })
    .order("last_seen_at", { ascending: false });

  if (error) {
    console.error("fetchAdvisorJobs failed:", error.message);
    return [];
  }

  return (data ?? []) as JobDashboardRow[];
}

export default async function AdvisorsPage() {
  const jobs = await fetchAdvisorJobs();

  return (
    <main className="max-w-[1040px] mx-auto px-4 md:px-5 py-7 md:py-8 pb-20">
      <AdvisorsPanel jobs={jobs} />
    </main>
  );
}
