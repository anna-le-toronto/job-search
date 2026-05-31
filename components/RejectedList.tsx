"use client";

import { useState, useMemo } from "react";
import type { JobDashboardRow } from "@/lib/supabase/types";
import { companySearchUrl } from "./ui/sources";

function getSkipReason(j: JobDashboardRow): string {
  // Bulk hard-filter skips store a flat skip_reason; scored skips store credibility.note
  return (
    j.rationale?.skip_reason ??
    j.rationale?.credibility?.note ??
    "Failed hard filter"
  );
}

export function RejectedList({ jobs }: { jobs: JobDashboardRow[] }) {
  const rejected = jobs.filter((j) => j.decision === "skip");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rejected;
    return rejected.filter((j) => {
      const reason = getSkipReason(j).toLowerCase();
      return (
        j.title.toLowerCase().includes(q) ||
        j.company.toLowerCase().includes(q) ||
        reason.includes(q)
      );
    });
  }, [rejected, query]);

  if (rejected.length === 0) return null;

  return (
    <div className="space-y-3">
      {/* Search input */}
      <div className="relative">
        <svg
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${rejected.length} rejected roles…`}
          className="w-full rounded-lg border border-line bg-panel pl-8 pr-3 py-2 text-[13px] text-fg placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/40"
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-fg transition-colors text-[11px]"
          >
            clear
          </button>
        )}
      </div>

      {/* Result count when filtering */}
      {query && (
        <p className="text-[12px] text-muted">
          {filtered.length === 0
            ? "No matches"
            : `${filtered.length} of ${rejected.length} shown`}
        </p>
      )}

      {/* List */}
      <div className="bg-panel border border-line rounded-xl divide-y divide-line">
        {filtered.length === 0 ? (
          <div className="px-4 py-6 text-center text-[13px] text-muted">
            No rejected roles match &ldquo;{query}&rdquo;
          </div>
        ) : (
          filtered.map((j) => {
            const reason = getSkipReason(j);
            return (
              <div
                key={j.id}
                className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 px-4 py-2.5 text-[13px]"
              >
                <div className="sm:flex-[3] min-w-0 break-words">
                  <span className="font-semibold text-fg">{j.title}</span>
                  <span className="text-muted">
                    {" — "}
                    <a
                      href={companySearchUrl(j.company)}
                      target="_blank"
                      rel="noopener"
                      className="hover:text-accent transition-colors"
                    >
                      {j.company}
                    </a>
                  </span>
                  {j.location && (
                    <span className="text-muted"> ({j.location})</span>
                  )}
                </div>
                <div className="sm:flex-[2] min-w-0 text-[12.5px] text-bad break-words">
                  {reason}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
