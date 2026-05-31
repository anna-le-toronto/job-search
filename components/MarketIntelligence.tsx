import { fetchBrandsDashboard } from "@/lib/brands/queries";
import type { BrandDashboardRow } from "@/lib/brands/types";
import { BrandRow } from "./BrandRow";
import { cn } from "./ui/cn";
import { MomentumBadge, StatusBadge, labelFor } from "./ui/BrandChrome";

/**
 * Market Intelligence — brand-level signal layer.
 *
 * Companion to the role-level dashboard. Answers "who's hiring right now
 * in my target industry" rather than "which roles should I apply to".
 *
 * Sections:
 *   A. Summary stat row
 *   B. Top Movers (strongest positive delta)
 *   C. Most Relevant (highest relevant-posting count / score)
 *   D. Full table (all brands, expandable)
 */
export async function MarketIntelligence() {
  const brands = await fetchBrandsDashboard();

  if (brands.length === 0) {
    return <EmptyState />;
  }

  const summary = summarize(brands);
  const topMovers = [...brands]
    .filter((b) => b.last_scanned_at && b.delta_total + b.delta_relevant > 0)
    .sort(
      (a, b) =>
        (b.delta_relevant * 2 + b.delta_total) -
        (a.delta_relevant * 2 + a.delta_total)
    )
    .slice(0, 5);
  const mostRelevant = [...brands]
    .filter((b) => b.relevant_postings > 0)
    .sort((a, b) => {
      if (b.relevant_postings !== a.relevant_postings) {
        return b.relevant_postings - a.relevant_postings;
      }
      return (b.hiring_momentum ?? 0) - (a.hiring_momentum ?? 0);
    })
    .slice(0, 5);

  return (
    <>
      <SummaryRow data={summary} />

      {topMovers.length > 0 && (
        <>
          <SectionHeading>Top Movers</SectionHeading>
          <CompactBrandList brands={topMovers} variant="movers" />
        </>
      )}

      {mostRelevant.length > 0 && (
        <>
          <SectionHeading>Most Relevant</SectionHeading>
          <CompactBrandList brands={mostRelevant} variant="relevant" />
        </>
      )}

      <SectionHeading>Tracked Brands</SectionHeading>
      <div className="bg-panel border border-line rounded-xl overflow-hidden">
        <div className="hidden md:grid grid-cols-[1.8fr_0.7fr_0.7fr_0.7fr_0.7fr_1fr_0.8fr_0.2fr] gap-2.5 px-4 py-3 text-[11px] uppercase tracking-wider text-muted border-b border-line">
          <div>Brand</div>
          <div className="text-right">Total</div>
          <div className="text-right">Relevant</div>
          <div className="text-right">Momentum</div>
          <div className="text-right">Change</div>
          <div>Last Scan</div>
          <div>Status</div>
          <div />
        </div>
        {brands.map((b) => (
          <BrandRow key={b.brand_id} brand={b} />
        ))}
      </div>
    </>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-[13px] uppercase tracking-wider font-semibold text-muted mt-8 mb-2.5">
      {children}
    </h2>
  );
}

function SummaryRow({ data }: { data: Summary }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 mt-6">
      <Stat label="Brands tracked" value={data.tracked} />
      <Stat label="Active hiring" value={data.activeHiring} tone="accent" />
      <Stat label="Relevant roles" value={data.relevantRoles} tone="good" />
      <Stat label="Avg momentum" value={data.avgMomentum ?? "—"} tone="mid" />
      <Stat label="Last refresh" value={data.lastRefresh ?? "—"} small />
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
  small,
}: {
  label: string;
  value: number | string;
  tone?: "accent" | "good" | "mid" | "bad";
  small?: boolean;
}) {
  return (
    <div className="bg-panel border border-line rounded-xl px-3 py-2.5">
      <div
        className={cn(
          "font-bold leading-none",
          small ? "text-[13px]" : "text-xl md:text-[22px]",
          tone === "accent" && "text-accent",
          tone === "good" && "text-good",
          tone === "mid" && "text-mid",
          tone === "bad" && "text-bad",
          !tone && "text-fg"
        )}
      >
        {value}
      </div>
      <div className="text-[10px] md:text-[11px] text-muted mt-1 uppercase tracking-wider">
        {label}
      </div>
    </div>
  );
}

function CompactBrandList({
  brands,
  variant,
}: {
  brands: BrandDashboardRow[];
  variant: "movers" | "relevant";
}) {
  return (
    <div className="bg-panel border border-line rounded-xl overflow-hidden">
      {brands.map((b, i) => {
        const status = labelFor(b);
        return (
          <div
            key={b.brand_id}
            className={cn(
              "flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]",
              i > 0 && "border-t border-line"
            )}
          >
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-fg truncate">{b.name}</div>
              <div className="text-muted text-xs mt-0.5 truncate">
                {b.category ?? "—"}
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {variant === "movers" ? (
                <DeltaChip delta={b.delta_relevant * 2 + b.delta_total} />
              ) : (
                <span className="text-good font-semibold">
                  {b.relevant_postings} relevant
                </span>
              )}
              <MomentumBadge value={b.hiring_momentum} />
              <StatusBadge label={status} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DeltaChip({ delta }: { delta: number }) {
  if (delta === 0) return <span className="text-muted text-xs">flat</span>;
  const tone = delta > 0 ? "text-good" : "text-bad";
  const prefix = delta > 0 ? "+" : "";
  return (
    <span className={cn("text-xs font-semibold", tone)}>
      {prefix}
      {delta}
    </span>
  );
}

interface Summary {
  tracked: number;
  activeHiring: number;
  relevantRoles: number;
  avgMomentum: number | null;
  lastRefresh: string | null;
}

function summarize(brands: BrandDashboardRow[]): Summary {
  const active = brands.filter((b) => b.active);
  const scanned = active.filter((b) => b.last_scanned_at != null);
  const hiring = scanned.filter(
    (b) => b.total_postings > 0 && b.scan_status === "ok"
  );
  const relevantRoles = scanned.reduce((s, b) => s + b.relevant_postings, 0);
  const momentumVals = scanned
    .map((b) => b.hiring_momentum)
    .filter((v): v is number => v != null);
  const avg =
    momentumVals.length > 0
      ? Math.round(
          momentumVals.reduce((s, v) => s + v, 0) / momentumVals.length
        )
      : null;
  const latestScan = scanned
    .map((b) => b.last_scanned_at!)
    .sort()
    .reverse()[0];

  return {
    tracked: active.length,
    activeHiring: hiring.length,
    relevantRoles,
    avgMomentum: avg,
    lastRefresh: latestScan ? fmtDate(latestScan) : null,
  };
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "2-digit",
  });
}

function EmptyState() {
  return (
    <section className="bg-panel border border-line rounded-xl p-6 md:p-8 mt-6 text-center">
      <h2 className="text-lg font-semibold">No brands tracked yet</h2>
      <p className="text-muted text-sm mt-2 max-w-md mx-auto">
        Seed the tracked-brand list, then run a scan:
      </p>
      <pre className="mt-4 inline-block text-left bg-panel-3 border border-line rounded-md px-3 py-2 text-xs font-mono text-fg leading-relaxed">
        {`# 1. Apply the schema once
# supabase/brands-schema.sql → SQL Editor

# 2. Seed brands from lib/brands/seed.ts
POST /api/brands/seed

# 3. Scan all brands
POST /api/brands/scan`}
      </pre>
      <p className="text-muted text-xs mt-4">
        Both endpoints require{" "}
        <code className="bg-panel-3 px-1.5 py-0.5 rounded">
          Authorization: Bearer $REFRESH_API_SECRET
        </code>
        .
      </p>
    </section>
  );
}
