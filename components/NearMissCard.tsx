"use client";

import { useState } from "react";
import type { JobDashboardRow } from "@/lib/supabase/types";
import { ScoreValue } from "./ui/Score";
import { CompanyIntel } from "./CompanyIntel";
import { CachedJd } from "./CachedJd";
import { sourceLabel, companySearchUrl } from "./ui/sources";

/**
 * Near-miss: role hard-failed a filter (location, comp floor, specialist, etc.)
 * but the company is still interesting. We score the company only.
 */
export function NearMissCard({ job }: { job: JobDashboardRow }) {
  const [mobileExpanded, setMobileExpanded] = useState(false);
  return (
    <article className="bg-panel-2 border border-line rounded-2xl p-4 md:p-5 mb-3.5">
      <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="text-base md:text-[17px] font-semibold">
            {job.title}{" "}
            <span className="text-muted font-normal">·{" "}
              <a
                href={companySearchUrl(job.company)}
                target="_blank"
                rel="noopener"
                className="hover:text-accent transition-colors"
              >
                {job.company}
              </a>
            </span>
          </h3>
          <div className="mt-1.5 text-[13px] flex flex-wrap gap-x-3.5 gap-y-1">
            {job.location && <span className="text-bad">{job.location}</span>}
            {job.salary_text && <span className="text-muted">{job.salary_text}</span>}
            {job.posted_at && (
              <span className="text-muted">
                Posted {new Date(job.posted_at).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-row md:flex-col gap-3 md:gap-1 sm:items-end">
          <div className="flex items-center gap-2 sm:justify-end text-xs">
            <span className="text-muted">Role Fit</span>
            <span className="text-muted font-semibold">N/A*</span>
          </div>
          <div className="flex items-center gap-2 sm:justify-end text-xs">
            <span className="text-muted">Company</span>
            <ScoreValue value={job.company_score} size="md" />
          </div>
          <div className="text-[10px] text-muted md:text-right">
            *Hard-fails a filter
          </div>
        </div>
      </div>

      {/* Mobile toggle */}
      <button
        onClick={() => setMobileExpanded((v) => !v)}
        className="md:hidden mt-3 w-full flex items-center justify-between text-[11px] uppercase tracking-wider text-muted py-2 border-t border-line hover:text-fg transition-colors"
      >
        <span>{mobileExpanded ? "Collapse" : "View details"}</span>
        <span>{mobileExpanded ? "▴" : "▾"}</span>
      </button>

      {/* Body — collapsed on mobile until expanded */}
      <div className={mobileExpanded ? "" : "hidden md:block"}>

      <CompanyIntel
        companyScore={job.company_score}
        rationale={job.rationale}
      />
      <CachedJd
        description={
          typeof job.raw_payload?.description === "string"
            ? (job.raw_payload.description as string)
            : null
        }
      />

      {job.rationale?.credibility?.note && (
        <div
          className={
            "mt-2.5 px-3 py-2 rounded-r-md border-l-[3px] bg-panel-2 text-[12.5px] text-muted " +
            (job.rationale.credibility.tone === "warn"
              ? "border-mid"
              : job.rationale.credibility.tone === "bad"
                ? "border-bad"
                : "border-good")
          }
        >
          <span className="text-fg font-semibold">Why skipped: </span>
          {job.rationale.credibility.note}
        </div>
      )}

      {job.source_url && (
        <div className="mt-4">
          <a
            href={job.source_url}
            target="_blank"
            rel="noopener"
            className="inline-block px-4 py-2 bg-panel-3 border border-line text-muted rounded-full font-medium text-[13px] hover:bg-[#f4f4f4] transition"
          >
            View on {sourceLabel(job.source)} →
          </a>
        </div>
      )}

      </div>{/* end mobile body */}
    </article>
  );
}
