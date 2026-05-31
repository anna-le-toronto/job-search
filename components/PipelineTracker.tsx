import Link from "next/link";
import type { JobDashboardRow } from "@/lib/supabase/types";
import { ScoreValue } from "./ui/Score";
import { DecisionBadge, decisionLook } from "./ui/Badge";
import { StatusDropdown } from "./StatusDropdown";
import { cn } from "./ui/cn";
import { companySearchUrl } from "./ui/sources";

/** Map a decision to the tab where its scored card lives. */
function decisionTab(d: JobDashboardRow["decision"]): "apply" | "low" | "skip" {
  if (d === "apply_now" || d === "apply_week") return "apply";
  if (d === "low_effort_rep" || d === "verify_first") return "low";
  return "skip";
}

export function PipelineTracker({ jobs }: { jobs: JobDashboardRow[] }) {
  const active = jobs.filter(
    (j) => j.decision && j.decision !== "skip" && j.is_active
  );
  if (active.length === 0) {
    return (
      <p className="text-muted text-sm bg-panel border border-line rounded-2xl p-4">
        No active pipeline roles yet. Run a weekly refresh to populate.
      </p>
    );
  }

  return (
    <div className="bg-panel border border-line rounded-2xl overflow-hidden">
      {/* Desktop: 5-col grid. Mobile: stacked cards. */}
      <div className="hidden md:grid grid-cols-[2.2fr_0.7fr_1.1fr_1fr_1fr] gap-2.5 items-center px-4 py-3 text-[11px] uppercase tracking-wider text-muted border-b border-line">
        <div>Role</div>
        <div>Blended</div>
        <div>Decision</div>
        <div>Effort · ROI</div>
        <div>Status</div>
      </div>

      {active.map((j) => (
        <div
          key={j.id}
          className="md:grid md:grid-cols-[2.2fr_0.7fr_1.1fr_1fr_1fr] md:gap-2.5 md:items-center md:px-4 md:py-3 p-4 border-t border-line first:border-t-0 text-[13px]"
        >
          <div className="min-w-0">
            <a
              href={companySearchUrl(j.company)}
              target="_blank"
              rel="noopener"
              className="font-semibold text-accent truncate block underline decoration-accent/40 underline-offset-[3px] hover:decoration-accent transition-colors"
              title="Search company website"
            >
              {j.company}
            </a>
            <Link
              href={`/?tab=${decisionTab(j.decision)}#job-${j.id}`}
              prefetch={false}
              className="text-muted text-xs truncate block hover:text-fg transition-colors"
              title="View scored details"
            >
              {j.title}
            </Link>
          </div>

          <div className="mt-2 md:mt-0 flex md:block items-center gap-2">
            <span className="md:hidden text-xs text-muted">Blended:</span>
            <ScoreValue value={j.blended_score} />
          </div>

          {/* Decision badge — desktop only; mobile shows in "More" */}
          <div className="hidden md:block mt-0">
            <DecisionBadge decision={j.decision} />
          </div>

          {/* Effort · ROI — desktop only; mobile shows in "More" */}
          <div className="hidden md:block mt-0 text-xs text-muted">
            <EffortRoi effort={j.effort_level} roi={j.roi_level} />
          </div>

          <div className="mt-2 md:mt-0">
            <StatusDropdown jobId={j.id} initialStatus={j.pipeline_status} />
          </div>

          {/* Mobile "More" — decision + effort/roi on demand */}
          <details className="md:hidden mt-2 text-xs text-muted">
            <summary className="cursor-pointer py-1 text-accent">More details ▾</summary>
            <div className="mt-1.5 space-y-1 pl-1">
              <div className="flex items-center gap-2">
                <span className="text-muted">Decision:</span>
                <DecisionBadge decision={j.decision} />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-muted">Effort · ROI:</span>
                <EffortRoi effort={j.effort_level} roi={j.roi_level} />
              </div>
            </div>
          </details>
        </div>
      ))}
    </div>
  );
}

function EffortRoi({
  effort,
  roi,
}: {
  effort: string | null;
  roi: string | null;
}) {
  const effortCls = effort === "low" ? "text-good" : effort === "medium" ? "text-mid" : effort === "high" ? "text-bad" : "text-muted";
  const roiCls = roi === "high" ? "text-good" : roi === "medium" ? "text-mid" : roi === "low" ? "text-bad" : "text-muted";
  return (
    <div className="flex items-center gap-1">
      <span className={cn(effortCls, "capitalize")}>{effort ?? "—"}</span>
      <span className="text-muted">·</span>
      <span className={cn(roiCls, "capitalize")}>{roi ?? "—"}</span>
    </div>
  );
}
