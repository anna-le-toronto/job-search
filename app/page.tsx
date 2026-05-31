import { Suspense } from "react";
import { fetchDashboardJobs, fetchLatestRefreshRun } from "@/lib/jobs/queries";
import { Header } from "@/components/Header";
import { SummaryStats, type TabKey } from "@/components/SummaryStats";
import { TodaysActions } from "@/components/TodaysActions";
import { PipelineTracker } from "@/components/PipelineTracker";
import { ScoredJobCard } from "@/components/ScoredJobCard";
import { NearMissCard } from "@/components/NearMissCard";
import { HistoryTable } from "@/components/HistoryTable";
import { RejectedList } from "@/components/RejectedList";
import { FooterNote } from "@/components/FooterNote";
import { FilterBar, type HistoryFilter } from "@/components/FilterBar";
import { SortControl, type SortKey } from "@/components/SortControl";
import { CollapsibleSection } from "@/components/CollapsibleSection";
import type { JobDashboardRow } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

const TAB_KEYS: TabKey[] = [
  "home",
  "apply",
  "low",
  "skip",
  "rejected",
  "us",
];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ f?: string; tab?: string; s?: string }>;
}) {
  const sp = await searchParams;
  // "home" is the default landing view (no ?tab param). Accept legacy "all" too.
  const raw = sp.tab === "all" ? "home" : sp.tab;
  const tab: TabKey = TAB_KEYS.includes(raw as TabKey)
    ? (raw as TabKey)
    : "home";
  const historyFilter: HistoryFilter = (sp.f as HistoryFilter) ?? "all";
  const sortKey: SortKey = sp.s === "date" ? "date" : "score";

  const [jobs, latestRun] = await Promise.all([
    fetchDashboardJobs(),
    fetchLatestRefreshRun(),
  ]);

  // Sort before bucketing so all tabs respect the chosen order.
  const sortedJobs =
    sortKey === "date"
      ? [...jobs].sort((a, b) => {
          const da = a.posted_at ? new Date(a.posted_at).getTime() : 0;
          const db = b.posted_at ? new Date(b.posted_at).getTime() : 0;
          return db - da; // newest first
        })
      : jobs; // DB already returns score desc

  // Categorize into buckets.
  const applyJobs = sortedJobs.filter(
    (j) => j.decision === "apply_now" || j.decision === "apply_week"
  );
  const lowEffortJobs = sortedJobs.filter(
    (j) => j.decision === "low_effort_rep" || j.decision === "verify_first"
  );
  // Skip = considered (has role or company score) but decision=skip — e.g. MAV + near-misses
  const skipJobs = sortedJobs.filter(
    (j) =>
      j.decision === "skip" &&
      (j.role_fit_score != null || j.company_score != null)
  );
  // Rejected = hard-filter fails with no scoring signal
  const rejectedJobs = sortedJobs.filter(
    (j) =>
      j.decision === "skip" &&
      j.role_fit_score == null &&
      j.company_score == null
  );
  // US = roles based in the US or explicitly remote-US eligible
  const usJobs = sortedJobs.filter((j) => isUSLocation(j.location));

  // Near-misses (location hard-fail, company-scored) are a subset of skipJobs.
  const nearMisses = skipJobs.filter((j) => j.role_fit_score == null);
  const scoredSkip = skipJobs.filter((j) => j.role_fit_score != null);

  const stats = {
    apply: applyJobs.length,
    lowEffort: lowEffortJobs.length,
    skip: skipJobs.length,
    rejected: rejectedJobs.length,
    total: jobs.length,
    us: usJobs.length,
  };

  const lastRefresh = latestRun?.started_at
    ? new Date(latestRun.started_at)
    : null;
  const nextRefresh = lastRefresh ? nextSaturday(lastRefresh) : null;

  // Section visibility per tab.
  // Home = nav/context only (no job cards). Other tabs = their category's cards.
  const showScored = tab === "apply" || tab === "low" || tab === "skip";
  const showNearMiss = tab === "skip";
  const showRejected = tab === "rejected";
  const showUS = tab === "us";
  const showPipeline = tab === "home";
  const showTodaysActions = tab === "home";
  const showHistory = tab === "home";
  const showFooterNote = tab === "home";

  const scoredForTab = (() => {
    if (tab === "apply") return applyJobs;
    if (tab === "low") return lowEffortJobs;
    if (tab === "skip") return scoredSkip;
    return [];
  })();

  const tabEmpty =
    (tab === "apply" && applyJobs.length === 0) ||
    (tab === "low" && lowEffortJobs.length === 0) ||
    (tab === "skip" && skipJobs.length === 0) ||
    (tab === "rejected" && rejectedJobs.length === 0) ||
    (tab === "us" && usJobs.length === 0);

  return (
    <main className="max-w-[1040px] mx-auto px-4 md:px-5 py-7 md:py-8" style={{ paddingBottom: "max(80px, env(safe-area-inset-bottom, 80px))" }}>
      <Header lastRefresh={lastRefresh} nextRefresh={nextRefresh} />
      <SummaryStats stats={stats} active={tab} />

      {jobs.length === 0 ? (
        <EmptyState />
      ) : tabEmpty ? (
        <TabEmptyState tab={tab} />
      ) : (
        <>
          {showTodaysActions && (
            <TodaysActions jobs={[...applyJobs, ...lowEffortJobs]} />
          )}

          {showPipeline && (
            <CollapsibleSection heading="Live Pipeline" defaultOpen>
              <PipelineTracker jobs={jobs} />
            </CollapsibleSection>
          )}

          {showScored && scoredForTab.length > 0 && (
            <div className="mt-8">
              <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5">
                <p className="text-[13px] uppercase tracking-wider font-semibold text-muted">
                  {scoredHeading(tab)}{" "}
                  <span className="normal-case font-normal text-[12px]">
                    ({scoredForTab.length})
                  </span>
                </p>
                <SortControl />
              </div>
              {scoredForTab.map((j) => (
                <ScoredJobCard key={j.id} job={j} />
              ))}
            </div>
          )}

          {showNearMiss && nearMisses.length > 0 && (
            <CollapsibleSection
              heading="Near-Misses — company-scored for reference"
              count={nearMisses.length}
            >
              {nearMisses.map((j) => (
                <NearMissCard key={j.id} job={j} />
              ))}
            </CollapsibleSection>
          )}

          {showHistory && (
            <CollapsibleSection heading="History" defaultOpen>
              <FilterBar />
              <Suspense fallback={null}>
                <HistoryTable jobs={applyHistoryFilter(jobs, historyFilter)} />
              </Suspense>
            </CollapsibleSection>
          )}

          {showRejected && rejectedJobs.length > 0 && (
            <div className="mt-8">
              <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5">
                <p className="text-[13px] uppercase tracking-wider font-semibold text-muted">
                  Rejected on Hard Filters{" "}
                  <span className="normal-case font-normal text-[12px]">
                    ({rejectedJobs.length})
                  </span>
                </p>
                <SortControl />
              </div>
              <RejectedList jobs={rejectedJobs} />
            </div>
          )}

          {showUS && usJobs.length > 0 && (
            <div className="mt-8">
              <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5">
                <p className="text-[13px] uppercase tracking-wider font-semibold text-muted">
                  US Remote / US-Based Roles{" "}
                  <span className="normal-case font-normal text-[12px]">
                    ({usJobs.length})
                  </span>
                </p>
                <SortControl />
              </div>
              {usJobs.map((j) =>
                j.role_fit_score != null ? (
                  <ScoredJobCard key={j.id} job={j} />
                ) : (
                  <NearMissCard key={j.id} job={j} />
                )
              )}
            </div>
          )}

          {showFooterNote && <FooterNote jobs={jobs} />}
        </>
      )}
    </main>
  );
}

function scoredHeading(tab: TabKey): string {
  if (tab === "apply") return "Apply This Week";
  if (tab === "low") return "Low-Effort Reps";
  if (tab === "skip") return "Skipped — considered but passing";
  return "Scored Roles";
}

/** Returns true if the location is US-based or explicitly remote-US eligible. */
function isUSLocation(location: string | null): boolean {
  if (!location) return false;
  return /united states|remote us|\bus[- ]only\b|remote.*us|, (AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\b/i.test(location);
}


function EmptyState() {
  return (
    <section className="bg-panel border border-line rounded-xl p-6 md:p-8 mt-6 text-center">
      <h2 className="text-lg font-semibold">No roles yet</h2>
      <p className="text-muted text-sm mt-2 max-w-md mx-auto">
        Run your first refresh to populate the dashboard. From Claude Code:
      </p>
      <pre className="mt-4 inline-block text-left bg-panel-3 border border-line rounded-md px-3 py-2 text-xs font-mono text-fg">
        POST /api/refresh {"{"} jobs: [...] {"}"}
      </pre>
      <p className="text-muted text-xs mt-4">
        See <code className="bg-panel-3 px-1.5 py-0.5 rounded">README.md</code>{" "}
        for the request format.
      </p>
    </section>
  );
}

function TabEmptyState({ tab }: { tab: TabKey }) {
  const titles: Record<Exclude<TabKey, "home">, string> = {
    apply: "Nothing to apply to this week",
    low: "No low-effort reps this week",
    skip: "No skipped roles",
    rejected: "Nothing rejected",
    us: "No US roles tracked yet",
  };
  if (tab === "home") return null;
  return (
    <section className="bg-panel border border-line rounded-xl p-6 md:p-8 mt-6 text-center">
      <h2 className="text-base font-semibold">
        {titles[tab]}
      </h2>
      <p className="text-muted text-sm mt-2">
        Click <strong className="text-fg">Home</strong> above, or run a weekly
        refresh.
      </p>
    </section>
  );
}

function applyHistoryFilter(
  jobs: JobDashboardRow[],
  f: HistoryFilter
): JobDashboardRow[] {
  const nonSkip = jobs.filter((j) => j.decision !== "skip");
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  switch (f) {
    case "new":
      return nonSkip.filter(
        (j) => new Date(j.first_seen_at).getTime() >= weekAgo
      );
    case "applied":
      return nonSkip.filter((j) => j.pipeline_status === "applied");
    case "interviewing":
      return nonSkip.filter(
        (j) =>
          j.pipeline_status === "interviewing" ||
          j.pipeline_status === "screening"
      );
    case "skipped":
      return jobs.filter(
        (j) => j.pipeline_status === "passed" || j.decision === "skip"
      );
    case "all":
    default:
      return nonSkip;
  }
}

function nextSaturday(from: Date): Date {
  const d = new Date(from);
  const day = d.getDay();
  const add = (6 - day + 7) % 7 || 7;
  d.setDate(d.getDate() + add);
  return d;
}
