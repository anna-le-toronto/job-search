"use client";

import { useState } from "react";
import type { JobDashboardRow } from "@/lib/supabase/types";
import { ScoreBlock } from "./ui/Score";
import { Chip, DecisionBadge, effortTone, roiTone } from "./ui/Badge";
import { CompanyIntel } from "./CompanyIntel";
import { HiringManager } from "./HiringManager";
import { CachedJd } from "./CachedJd";
import { StatusDropdown, STATUS_LABELS } from "./StatusDropdown";
import { sourceLabel, companySearchUrl } from "./ui/sources";

export function ScoredJobCard({ job }: { job: JobDashboardRow }) {
  const [expanded, setExpanded] = useState(false);
  const whyFits = job.rationale?.why_fits ?? [];
  const credibility = job.rationale?.credibility;

  return (
    <article
      id={`job-${job.id}`}
      className="bg-white border border-[#e8e8e8] rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.06)] p-4 md:p-5 mb-3.5 scroll-mt-24"
    >
      {/* Head: title/meta + score block stacked on mobile, side-by-side desktop */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="text-base md:text-[17px] font-semibold">
            {job.title}{" "}
            <span className="text-muted font-normal">·{" "}
              <a
                href={companySearchUrl(job.company)}
                target="_blank"
                rel="noopener"
                className="hover:text-[#3863f6] transition-colors"
                onClick={(e) => e.stopPropagation()}
              >
                {job.company}
              </a>
            </span>
          </h3>
          <div className="mt-1.5 text-[13px] text-muted flex flex-wrap gap-x-3.5 gap-y-1">
            {job.location && <span>{job.location}</span>}
            {job.salary_text && <span>{job.salary_text}</span>}
            {job.posted_at && (
              <span>
                Posted {new Date(job.posted_at).toLocaleDateString()}
              </span>
            )}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Chip
              label="Effort:"
              value={capitalize(job.effort_level)}
              tone={effortTone(job.effort_level)}
            />
            <Chip
              label="ROI:"
              value={capitalize(job.roi_level)}
              tone={roiTone(job.roi_level)}
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:justify-end md:flex-col gap-3 md:gap-2">
          <ScoreBlock
            roleFit={job.role_fit_score}
            company={job.company_score}
            blended={job.blended_score}
          />
          <div className="md:text-right">
            <DecisionBadge decision={job.decision} />
          </div>
        </div>
      </div>

      {/* Expand/collapse toggle */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="mt-3 w-full flex items-center justify-between text-[11px] uppercase tracking-wider text-muted py-3 border-t border-[#e8e8e8] hover:text-fg transition-colors"
      >
        <span>{expanded ? "Collapse" : "View details"}</span>
        <span>{expanded ? "▴" : "▾"}</span>
      </button>

      {/* Body — hidden until expanded */}
      {expanded && (
        <div>
          {/* Why it fits */}
          {whyFits.length > 0 && (
            <div className="mt-3.5 bg-[#f4f4f4] border-l-[3px] border-accent rounded-r-lg px-3.5 py-3">
              <h4 className="text-[11px] uppercase tracking-wider font-semibold text-muted mb-1.5">
                Why the role fits
              </h4>
              <ul className="list-disc pl-5 text-[13px] space-y-1">
                {whyFits.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <CompanyIntel
            companyScore={job.company_score}
            rationale={job.rationale}
          />
          <HiringManager rationale={job.rationale} />
          <CachedJd
            description={
              typeof job.raw_payload?.description === "string"
                ? (job.raw_payload.description as string)
                : null
            }
          />

          {credibility?.note && (
            <div
              className={
                "mt-2.5 px-3 py-2 rounded-r-md border-l-[3px] bg-[#fafafa] text-[12.5px] text-muted " +
                (credibility.tone === "warn"
                  ? "border-mid"
                  : credibility.tone === "bad"
                    ? "border-bad"
                    : "border-good")
              }
            >
              <span className="text-fg font-semibold">Posting credibility: </span>
              {credibility.note}
            </div>
          )}

          {/* Footer: apply + status */}
          <div className="mt-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
            {job.source_url ? (
              <a
                href={job.source_url}
                target="_blank"
                rel="noopener"
                className="flex sm:inline-flex items-center justify-center px-4 py-2.5 sm:py-2 bg-[#3863f6] text-white rounded-full font-semibold text-[13px] hover:opacity-90 transition"
              >
                Apply on {sourceLabel(job.source)} →
              </a>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className="whitespace-nowrap">
                Status ({STATUS_LABELS[job.pipeline_status]}):
              </span>
              <div className="flex-1 sm:flex-initial">
                <StatusDropdown
                  jobId={job.id}
                  initialStatus={job.pipeline_status}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

function capitalize(s: string | null): string | undefined {
  if (!s) return undefined;
  return s.charAt(0).toUpperCase() + s.slice(1);
}
