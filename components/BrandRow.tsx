"use client";

import { useState, useTransition } from "react";
import { toggleBrandWatchlist } from "@/app/actions";
import type { BrandDashboardRow, BrandPosting } from "@/lib/brands/types";
import { cn } from "./ui/cn";
import { MomentumBadge, StatusBadge, labelFor } from "./ui/BrandChrome";

/**
 * One expandable row in the Tracked Brands table.
 *
 * Collapsed: brand name, total, relevant, momentum, delta, last scan, status.
 * Expanded:
 *   - careers page link (safe external)
 *   - ATS source label
 *   - scan error / fallback reason when applicable
 *   - relevant jobs list
 *   - other jobs list
 *   - notes
 *   - actions: watchlist toggle, refresh, view careers
 */
export function BrandRow({ brand: b }: { brand: BrandDashboardRow }) {
  const [open, setOpen] = useState(false);
  const status = labelFor(b);

  return (
    <div className="border-t border-line first:border-t-0">
      {/* Collapsed row */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full text-left md:grid md:grid-cols-[1.8fr_0.7fr_0.7fr_0.7fr_0.7fr_1fr_0.8fr_0.2fr] md:gap-2.5 md:items-center md:px-4 md:py-3 p-4 hover:bg-panel-2 transition-colors"
        aria-expanded={open}
      >
        <div className="min-w-0">
          <div className="font-semibold text-fg flex items-center gap-2">
            {b.name}
            {b.watchlist && (
              <span
                className="text-accent text-xs"
                title="On your watchlist"
                aria-label="On watchlist"
              >
                ★
              </span>
            )}
          </div>
          <div className="text-muted text-xs mt-0.5 truncate">
            {b.category ?? "—"}
          </div>
        </div>

        <MobileCell label="Total" className="md:text-right tabular-nums">
          {b.total_postings}
        </MobileCell>
        <MobileCell label="Relevant" className="md:text-right">
          <span
            className={cn(
              "tabular-nums",
              b.relevant_postings > 0 ? "text-good font-semibold" : "text-muted"
            )}
          >
            {b.relevant_postings}
          </span>
        </MobileCell>
        <MobileCell label="Momentum" className="md:text-right">
          <MomentumBadge value={b.hiring_momentum} />
        </MobileCell>
        <MobileCell label="Change" className="md:text-right">
          <DeltaText delta={b.delta_total} relevantDelta={b.delta_relevant} />
        </MobileCell>
        <MobileCell label="Last scan" className="text-muted text-xs">
          {b.last_scanned_at ? fmtDate(b.last_scanned_at) : "—"}
        </MobileCell>
        <MobileCell label="Status">
          <StatusBadge label={status} />
        </MobileCell>
        <div className="hidden md:flex md:justify-end text-muted text-[11px] uppercase tracking-wider">
          {open ? "Hide ▾" : "Open ▸"}
        </div>
      </button>

      {open && (
        <div className="px-4 pb-4 md:px-6 md:pb-5 border-t border-line bg-panel-2">
          <Expanded brand={b} />
        </div>
      )}
    </div>
  );
}

function Expanded({ brand: b }: { brand: BrandDashboardRow }) {
  const relevant = b.postings?.relevant ?? [];
  const other = b.postings?.other ?? [];

  return (
    <div className="pt-4 space-y-4">
      {/* Meta row */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        {b.careers_url && (
          <a
            href={b.careers_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent hover:underline"
          >
            View careers site →
          </a>
        )}
        <span className="text-muted">
          ATS:{" "}
          <span className="text-fg">
            {b.ats_provider ?? "generic / manual"}
          </span>
        </span>
        {b.last_scanned_at && (
          <span className="text-muted">
            Scanned <span className="text-fg">{fmtDateTime(b.last_scanned_at)}</span>
          </span>
        )}
        <WatchlistToggle slug={b.slug} current={b.watchlist} />
        <RefreshButton slug={b.slug} />
        <CopySummaryButton brand={b} />
      </div>

      {b.scan_status && b.scan_status !== "ok" && (
        <ScanStatusNotice
          status={b.scan_status}
          error={b.scan_error}
          careersUrl={b.careers_url}
        />
      )}

      {b.notes && (
        <div className="text-xs text-muted bg-panel border border-line rounded-md px-3 py-2">
          <span className="text-fg font-semibold">Notes:</span> {b.notes}
        </div>
      )}

      {relevant.length > 0 && (
        <PostingsList title="Relevant Roles" items={relevant} highlight />
      )}
      {other.length > 0 && (
        <PostingsList
          title={`Other Roles (${other.length})`}
          items={other.slice(0, 10)}
        />
      )}

      {b.prev_scanned_at && (
        <div className="text-[11px] text-muted">
          Previous scan {fmtDate(b.prev_scanned_at)}: {b.prev_total_postings}{" "}
          total · {b.prev_relevant_postings} relevant
        </div>
      )}
    </div>
  );
}

function PostingsList({
  title,
  items,
  highlight = false,
}: {
  title: string;
  items: BrandPosting[];
  highlight?: boolean;
}) {
  return (
    <div>
      <h3 className="text-[11px] uppercase tracking-wider font-semibold text-muted mb-2">
        {title}
      </h3>
      <ul className="divide-y divide-line border border-line rounded-md bg-panel">
        {items.map((p, i) => (
          <li key={`${p.url}-${i}`} className="px-3 py-2 flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <a
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "text-[13px] font-medium hover:underline truncate block",
                  highlight ? "text-accent" : "text-fg"
                )}
              >
                {p.title}
              </a>
              <div className="text-muted text-[11px] mt-0.5">
                {[p.department, p.location].filter(Boolean).join(" · ") || "—"}
              </div>
            </div>
            <div className="shrink-0 text-[10px] uppercase tracking-wider text-muted tabular-nums">
              {p.relevance}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ScanStatusNotice({
  status,
  error,
  careersUrl,
}: {
  status: string;
  error: string | null;
  careersUrl: string | null;
}) {
  const tone =
    status === "failed"
      ? "bg-bad/10 text-bad border-bad/30"
      : "bg-mid/10 text-mid border-mid/30";
  const label =
    status === "failed"
      ? "Scan failed"
      : status === "ats_unsupported"
      ? "ATS not supported"
      : status === "manual_source_needed"
      ? "Manual source needed"
      : "No data";
  return (
    <div
      className={cn(
        "text-xs border rounded-md px-3 py-2 flex flex-wrap items-center gap-2",
        tone
      )}
    >
      <span className="font-semibold uppercase tracking-wider text-[10px]">
        {label}
      </span>
      {error && <span className="opacity-80">{error}</span>}
      {careersUrl && (
        <a
          href={careersUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline ml-auto"
        >
          Check manually →
        </a>
      )}
    </div>
  );
}

function WatchlistToggle({
  slug,
  current,
}: {
  slug: string;
  current: boolean;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => toggleBrandWatchlist(slug, !current))}
      className={cn(
        "text-xs px-2 py-1 rounded-md border transition-colors",
        current
          ? "bg-accent/10 text-accent border-accent/30"
          : "bg-panel-3 border-line text-muted hover:text-fg hover:border-muted"
      )}
    >
      {current ? "★ On watchlist" : "☆ Add to watchlist"}
    </button>
  );
}

function RefreshButton({ slug }: { slug: string }) {
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function onClick() {
    setPending(true);
    setMsg(null);
    try {
      const res = await fetch("/api/brands/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
      });
      if (res.ok) {
        setMsg("Scanned. Refresh page to see updates.");
      } else {
        const data = await res.json().catch(() => ({}));
        setMsg(data.error ?? `HTTP ${res.status}`);
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={onClick}
        className="text-xs px-2 py-1 rounded-md border bg-panel-3 border-line text-muted hover:text-fg hover:border-muted disabled:opacity-50"
      >
        {pending ? "Refreshing…" : "↻ Refresh"}
      </button>
      {msg && <span className="text-[11px] text-muted">{msg}</span>}
    </>
  );
}

function CopySummaryButton({ brand: b }: { brand: BrandDashboardRow }) {
  const [done, setDone] = useState(false);
  async function onClick() {
    const summary = buildSummaryText(b);
    try {
      await navigator.clipboard.writeText(summary);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      /* no-op — clipboard may be unavailable */
    }
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-xs px-2 py-1 rounded-md border bg-panel-3 border-line text-muted hover:text-fg hover:border-muted"
    >
      {done ? "Copied" : "Copy summary"}
    </button>
  );
}

function buildSummaryText(b: BrandDashboardRow): string {
  const lines = [
    `${b.name} — ${b.category ?? "—"}`,
    `Total roles: ${b.total_postings} (Δ${signed(b.delta_total)})`,
    `Relevant roles: ${b.relevant_postings} (Δ${signed(b.delta_relevant)})`,
    `Hiring momentum: ${b.hiring_momentum ?? "—"}`,
    `Last scan: ${b.last_scanned_at ?? "—"}`,
  ];
  if (b.careers_url) lines.push(`Careers: ${b.careers_url}`);
  return lines.join("\n");
}

function signed(n: number): string {
  if (n === 0) return "0";
  return n > 0 ? `+${n}` : String(n);
}

function DeltaText({
  delta,
  relevantDelta,
}: {
  delta: number;
  relevantDelta: number;
}) {
  if (delta === 0 && relevantDelta === 0) {
    return <span className="text-muted text-xs">flat</span>;
  }
  return (
    <span className="text-xs tabular-nums">
      <span
        className={cn(
          "font-semibold",
          delta > 0 && "text-good",
          delta < 0 && "text-bad",
          delta === 0 && "text-muted"
        )}
      >
        {signed(delta)}
      </span>
      <span className="text-muted">
        {" "}
        / {signed(relevantDelta)} rel
      </span>
    </span>
  );
}

function MobileCell({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("mt-1 md:mt-0", className)}>
      <span className="md:hidden text-xs text-muted mr-2">{label}:</span>
      {children}
    </div>
  );
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "2-digit",
  });
}

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
