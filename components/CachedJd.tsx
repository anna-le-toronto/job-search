"use client";

import { useState } from "react";
import { cn } from "./ui/cn";

/**
 * Self-hosted JD cache. Both Indeed and LinkedIn postings get taken down or
 * moved behind login walls over time, and external archivers (Wayback,
 * archive.today) can't reliably save them. Instead we cache the JD text we
 * retrieved during ingest and render it here. Persists regardless of what
 * the source site does later.
 */
export function CachedJd({ description }: { description: string | null | undefined }) {
  const [open, setOpen] = useState(false);
  if (!description || !description.trim()) return null;

  return (
    <div className="mt-3 bg-panel-2 border border-line rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full text-left px-3.5 py-2.5 flex items-center gap-2 flex-wrap hover:bg-panel-3 transition-colors"
        aria-expanded={open}
      >
        <span className="text-[11px] uppercase tracking-wider font-semibold text-muted whitespace-nowrap">
          Cached JD
        </span>
        <span className="text-muted hidden sm:inline">·</span>
        <span className="flex-1 min-w-0 text-[12.5px] text-muted">
          Self-hosted archive ({description.length.toLocaleString()} chars).
          Works even after the posting is taken down.
        </span>
        <span
          className={cn(
            "text-[11px] uppercase tracking-wider whitespace-nowrap transition-colors",
            open ? "text-fg" : "text-muted"
          )}
        >
          {open ? "Hide ▾" : "Read ▸"}
        </span>
      </button>
      {open && (
        <div className="px-3.5 pb-3.5 pt-3 border-t border-line text-[13px] leading-relaxed text-fg whitespace-pre-wrap max-h-[520px] overflow-y-auto">
          {description}
        </div>
      )}
    </div>
  );
}
