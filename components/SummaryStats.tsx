import Link from "next/link";
import { cn } from "./ui/cn";

export type TabKey =
  | "home"
  | "apply"
  | "low"
  | "skip"
  | "rejected"
  | "us";

export interface SummaryStatsData {
  apply: number;
  lowEffort: number;
  skip: number;
  rejected: number;
  total: number;
  us: number;
}

/**
 * Top-of-page tab strip. 5 tiles — Home + the 4 category counters.
 * Clicking an inactive tile narrows the view to that category's content.
 * Clicking the active tile returns to Home (the nav/context view).
 *
 * Layout:
 *   mobile: Home full-width + 2×2 grid of category tiles
 *   desktop: 5 tiles side-by-side
 */
export function SummaryStats({
  stats,
  active,
}: {
  stats: SummaryStatsData;
  active: TabKey;
}) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5 mt-4">
      <HomeTile active={active} total={stats.total} />
      <Tile
        tab="apply"
        active={active}
        label="Apply this week"
        n={stats.apply}
        tone="accent"
      />
      <Tile
        tab="low"
        active={active}
        label="Low-effort rep"
        n={stats.lowEffort}
        tone="mid"
      />
      <Tile tab="skip" active={active} label="Skip" n={stats.skip} tone="bad" />
      <Tile tab="rejected" active={active} label="Rejected" n={stats.rejected} />
      <Tile tab="us" active={active} label="US Remote" n={stats.us} />
    </div>
  );
}

function HomeTile({ active, total }: { active: TabKey; total: number }) {
  const isActive = active === "home";
  return (
    <Link
      href="/"
      prefetch={false}
      aria-pressed={isActive}
      className={cn(
        "col-span-2 md:col-span-1 block rounded-2xl px-3 py-2.5 border shadow-card transition-colors",
        isActive
          ? "bg-[#3863f6] border-[#3863f6] text-white"
          : "bg-white border-[#e8e8e8] text-muted hover:border-[#d0d0d0] hover:bg-[#f4f4f4]"
      )}
    >
      <div className="flex items-center gap-2">
        <svg
          viewBox="0 0 24 24"
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 11.5 12 4l9 7.5" />
          <path d="M5 10v10h14V10" />
        </svg>
        <span
          className={cn(
            "text-base md:text-[18px] font-bold leading-none",
            isActive ? "text-white" : "text-fg"
          )}
        >
          Home
        </span>
      </div>
      <div className={cn("text-[10px] md:text-[11px] mt-1 uppercase tracking-wider", isActive ? "text-white/70" : "text-muted")}>
        Summary · {total} tracked
      </div>
    </Link>
  );
}

function Tile({
  tab,
  active,
  label,
  n,
  tone,
}: {
  tab: TabKey;
  active: TabKey;
  label: string;
  n: number;
  tone?: "accent" | "mid" | "bad";
}) {
  const isActive = active === tab;
  const href = isActive ? "/" : `/?tab=${tab}`;
  return (
    <Link
      href={href}
      prefetch={false}
      aria-pressed={isActive}
      className={cn(
        "block bg-white border rounded-2xl shadow-card px-3 py-2.5 transition-colors",
        isActive
          ? "border-[#3863f6] ring-1 ring-[#3863f6]/20"
          : "border-[#e8e8e8] hover:border-[#d0d0d0] hover:bg-[#f4f4f4]"
      )}
    >
      <div
        className={cn(
          "text-xl md:text-[22px] font-bold leading-none",
          tone === "accent" && "text-accent",
          tone === "mid" && "text-mid",
          tone === "bad" && "text-bad",
          !tone && "text-fg"
        )}
      >
        {n}
      </div>
      <div className="text-[10px] md:text-[11px] text-muted mt-1 uppercase tracking-wider">
        {label}
      </div>
    </Link>
  );
}
