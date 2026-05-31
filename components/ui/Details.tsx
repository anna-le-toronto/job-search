"use client";

import { useState, type ReactNode } from "react";
import { cn } from "./cn";

/**
 * Collapsible with a one-line summary. Mirrors the prototype's
 * "Company Intel" / "Hiring Manager" collapsible pattern. Uses React state
 * rather than <details> so mobile taps get sensible accessibility.
 */
export function CollapsibleRow({
  label,
  summary,
  defaultOpen = false,
  children,
}: {
  label: string;
  summary: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="mt-3 bg-panel-2 border border-line rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full text-left px-3.5 py-2.5 flex items-start gap-2 flex-wrap hover:bg-panel-3 transition-colors"
        aria-expanded={open}
      >
        <span className="text-[11px] uppercase tracking-wider font-semibold text-muted whitespace-nowrap">
          {label}
        </span>
        <span className="text-muted hidden sm:inline">·</span>
        <span className="flex-1 min-w-0 text-[13px] text-fg">{summary}</span>
        <span
          className={cn(
            "text-[11px] uppercase tracking-wider whitespace-nowrap transition-colors",
            open ? "text-fg" : "text-muted"
          )}
        >
          {open ? "Hide ▾" : "Details ▸"}
        </span>
      </button>
      {open && (
        <div className="px-3.5 pb-3.5 pt-3 border-t border-line">{children}</div>
      )}
    </div>
  );
}
