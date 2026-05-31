import type { BrandDashboardRow, StatusLabel } from "@/lib/brands/types";
import { statusLabel } from "@/lib/brands/momentum";
import { cn } from "./cn";

/**
 * Shared presentational atoms for Market Intelligence. Kept free of
 * server-only imports so client components can consume them.
 */

export function MomentumBadge({ value }: { value: number | null }) {
  if (value == null) {
    return (
      <span className="inline-block px-2 py-0.5 rounded-md text-[11px] text-muted border border-line bg-panel-3">
        —
      </span>
    );
  }
  const tone =
    value >= 70 ? "good" : value >= 40 ? "mid" : value >= 15 ? "bad" : "muted";
  return (
    <span
      className={cn(
        "inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold border tabular-nums",
        tone === "good" && "bg-good/10 text-good border-good/30",
        tone === "mid" && "bg-mid/10 text-mid border-mid/30",
        tone === "bad" && "bg-bad/10 text-bad border-bad/30",
        tone === "muted" && "bg-panel-3 text-muted border-line"
      )}
    >
      {value}
    </span>
  );
}

export function StatusBadge({ label }: { label: StatusLabel }) {
  return (
    <span
      className={cn(
        "inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap",
        statusTone(label)
      )}
    >
      {label}
    </span>
  );
}

function statusTone(label: StatusLabel): string {
  switch (label) {
    case "Growing":
      return "bg-good/10 text-good border-good/30";
    case "Active":
      return "bg-accent/10 text-accent border-accent/30";
    case "Mixed":
      return "bg-mid/10 text-mid border-mid/30";
    case "Quiet":
    case "No data":
    default:
      return "bg-panel-3 text-muted border-line";
  }
}

export function labelFor(b: BrandDashboardRow): StatusLabel {
  return statusLabel({
    totalPostings: b.total_postings,
    relevantPostings: b.relevant_postings,
    deltaTotal: b.delta_total,
    deltaRelevant: b.delta_relevant,
    hasData: b.last_scanned_at != null && b.scan_status === "ok",
  });
}
