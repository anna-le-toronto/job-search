"use client";

import { useState } from "react";
import { cn } from "@/components/ui/cn";

type Tone = "good" | "mid" | "bad" | "neutral";

// Glyph for each tone — kept small and semantic, not decorative
const TONE_GLYPH: Record<Tone, string> = {
  good: "✓",
  mid: "·",   // quieter than ⚠ — reduces technical/alarm feel
  bad: "✕",
  neutral: "–",
};

const TONE_COLOR: Record<Tone, string> = {
  good: "text-[#1a7a4a]",
  mid: "text-[#b45309]",
  bad: "text-[#c0392b]",
  neutral: "text-[#9aa0b2]",
};

const TONE_SUMMARY_COLOR: Record<Tone, string> = {
  good: "text-[#1a7a4a]",
  mid: "text-[#b45309]",
  bad: "text-[#c0392b]",
  neutral: "text-[#3a3f52]",
};

const TONE_BORDER: Record<Tone, string> = {
  good: "border-[#1a7a4a]",
  mid: "border-[#b45309]",
  bad: "border-[#c0392b]",
  neutral: "border-[#e8e8e8]",
};

interface EvidenceItem {
  text: string;
  tone?: Tone;
}

interface BreakdownItem {
  label: string;
  value: number;
  max?: number;
  weight?: string;
}

interface ExpandableLogicPanelProps {
  label: string;
  summary: string;
  summaryTone?: Tone;
  evidence?: EvidenceItem[];
  breakdown?: BreakdownItem[];
  defaultExpanded?: boolean;
  tone?: Tone;
  className?: string;
  children?: React.ReactNode;
}

export function ExpandableLogicPanel({
  label,
  summary,
  summaryTone = "neutral",
  evidence = [],
  breakdown = [],
  defaultExpanded = false,
  tone,
  className,
  children,
}: ExpandableLogicPanelProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div className={cn(className)}>
      {/* Toggle */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between py-3.5 border-t border-[#eeeeee] group active:opacity-60 transition-opacity duration-100"
      >
        <span className="text-[10px] uppercase tracking-[0.13em] text-[#9aa0b2] font-semibold group-hover:text-[#5a6070] transition-colors duration-150">
          {label}
        </span>
        <span className="flex items-center gap-2.5">
          <span
            className={cn(
              "text-[13px] font-medium",
              TONE_SUMMARY_COLOR[summaryTone]
            )}
          >
            {summary}
          </span>
          <span className="text-[9px] text-[#b4b8c6] group-hover:text-[#7a8199] transition-colors duration-150">
            {expanded ? "▴" : "▾"}
          </span>
        </span>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div
          className={cn(
            "pb-2 animate-fade-in",
            tone
              ? cn("bg-[#fafaf9] border-l-[2px] rounded-r-md px-4 py-3.5", TONE_BORDER[tone])
              : "pt-2.5"
          )}
        >
          {/* Evidence */}
          {evidence.length > 0 && (
            <ul className="space-y-2">
              {evidence.map((item, i) => {
                const t = item.tone ?? "neutral";
                return (
                  <li key={i} className="flex items-start gap-2.5 text-[13px] leading-relaxed">
                    <span
                      className={cn(
                        "shrink-0 w-3.5 text-center font-bold mt-[2px]",
                        t === "mid" ? "text-[14px]" : "text-[11px]",
                        TONE_COLOR[t]
                      )}
                    >
                      {TONE_GLYPH[t]}
                    </span>
                    <span className="text-[#2e3347]">{item.text}</span>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Score bars */}
          {breakdown.length > 0 && (
            <div className="space-y-3.5">
              {breakdown.map((item) => {
                const pct = Math.round((item.value / (item.max ?? 10)) * 100);
                return (
                  <div key={item.label}>
                    <div className="flex justify-between items-baseline mb-1.5">
                      <span className="text-[11px] text-[#9aa0b2]">
                        {item.label}
                        {item.weight && (
                          <span className="ml-1 text-[9px] text-[#9aa0b2]/55">
                            {item.weight}
                          </span>
                        )}
                      </span>
                      <span className="text-[12px] font-semibold text-[#2e3347] tabular-nums">
                        {item.value.toFixed(1)}
                      </span>
                    </div>
                    <div className="h-[3px] bg-[#eeeeee] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#3863f6] rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {children && <div className="mt-3">{children}</div>}
        </div>
      )}
    </div>
  );
}
