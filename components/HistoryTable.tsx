import type { JobDashboardRow } from "@/lib/supabase/types";
import { STATUS_LABELS } from "./StatusDropdown";
import { decisionLook } from "./ui/Badge";
import { companySearchUrl } from "./ui/sources";

/**
 * Persistent job history across refreshes. Rendered from Supabase,
 * not localStorage. Non-skip only (matches the user's original preference).
 *
 * Desktop: 5-col table. Mobile: stacked cards.
 */
export function HistoryTable({ jobs }: { jobs: JobDashboardRow[] }) {
  if (jobs.length === 0) {
    return (
      <p className="bg-panel border border-line rounded-2xl p-5 text-muted text-[13px]">
        No tracked roles yet. Non-skip roles from future refreshes will appear
        here automatically.
      </p>
    );
  }

  return (
    <div className="bg-panel border border-line rounded-2xl overflow-hidden">
      {/* Desktop header */}
      <div className="hidden md:grid grid-cols-[2.4fr_1fr_1fr_1fr_0.8fr] gap-2.5 px-4 py-3 text-[11px] uppercase tracking-wider text-muted border-b border-line">
        <div>Role</div>
        <div>Decision</div>
        <div>Pipeline Status</div>
        <div>First / Last Seen</div>
        <div />
      </div>

      {jobs.map((j) => (
        <div
          key={j.id}
          className="md:grid md:grid-cols-[2.4fr_1fr_1fr_1fr_0.8fr] md:gap-2.5 md:items-center md:px-4 md:py-3 p-4 border-t border-line first:border-t-0 text-[13px]"
        >
          <div className="min-w-0">
            <div className="font-semibold text-fg">
              {j.title}
              {isNew(j) && (
                <span className="ml-2 inline-block bg-good/10 text-good text-[10px] px-1.5 py-0.5 rounded uppercase tracking-wider font-bold align-middle">
                  New
                </span>
              )}
            </div>
            <a
              href={companySearchUrl(j.company)}
              target="_blank"
              rel="noopener"
              className="text-muted text-xs mt-0.5 hover:text-accent transition-colors block"
            >
              {j.company}
            </a>
          </div>
          <div className="mt-2 md:mt-0">
            <span className="md:hidden text-xs text-muted">Decision: </span>
            {j.decision ? decisionLook(j.decision).label : "—"}
          </div>
          <div className="mt-1 md:mt-0">
            <span className="md:hidden text-xs text-muted">Status: </span>
            {STATUS_LABELS[j.pipeline_status]}
          </div>
          <div className="mt-1 md:mt-0 text-muted text-[11px] leading-tight">
            <span className="md:hidden mr-1">Seen:</span>
            First: {fmt(j.first_seen_at)}
            <br />
            Last: {fmt(j.last_seen_at)}
          </div>
          <div className="mt-2 md:mt-0 md:text-right flex md:justify-end gap-3 text-xs">
            {j.source_url && (
              <a
                href={j.source_url}
                target="_blank"
                rel="noopener"
                className="text-accent hover:underline"
                title="Open the original posting (may be removed over time)"
              >
                View →
              </a>
            )}
            <a
              href={`/archive/${j.id}`}
              className="text-muted hover:text-accent hover:underline"
              title="Open the self-hosted JD snapshot — works even if the posting is taken down"
            >
              Archive →
            </a>
          </div>
        </div>
      ))}
    </div>
  );
}

function isNew(j: JobDashboardRow): boolean {
  // "New" = first seen within the last 7 days.
  const first = new Date(j.first_seen_at).getTime();
  return Date.now() - first < 7 * 24 * 60 * 60 * 1000;
}

function fmt(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "2-digit",
  });
}
