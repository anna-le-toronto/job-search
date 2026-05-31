"use client";

import { useState } from "react";
import { cn } from "@/components/ui/cn";

type Tone = "good" | "mid" | "bad" | "neutral";

// Inactive tier tone — quieter than the full semantic colors
const INACTIVE_TONE_TEXT: Record<Tone, string> = {
  good: "text-[#6b9e7e]",   // muted green
  mid: "text-[#b08050]",    // muted amber
  bad: "text-[#a06060]",    // muted red
  neutral: "text-[#8a8fa0]",
};

export interface RecommendationTier {
  id: string;
  label: string;
  value?: string | number;
  evidence?: string[];
  tone?: Tone;
}

interface RecommendationCardProps {
  tiers: RecommendationTier[];
  defaultSelected: string;
  selected?: string;
  onSelect?: (tierId: string) => void;
  confirmLabel?: string;
  onConfirm?: (tierId: string) => void;
  showConfirm?: boolean;
  systemRecommendation?: string;
  onOverride?: (tierId: string) => void;
  className?: string;
}

export function RecommendationCard({
  tiers,
  defaultSelected,
  selected: controlledSelected,
  onSelect,
  confirmLabel,
  onConfirm,
  showConfirm = false,
  systemRecommendation,
  onOverride,
  className,
}: RecommendationCardProps) {
  const [internalSelected, setInternalSelected] = useState(defaultSelected);
  const selected = controlledSelected ?? internalSelected;

  function handleSelect(tierId: string) {
    setInternalSelected(tierId);
    onSelect?.(tierId);
    if (systemRecommendation && tierId !== systemRecommendation) {
      onOverride?.(tierId);
    }
  }

  const selectedTier = tiers.find((t) => t.id === selected);

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {tiers.map((tier) => {
        const isSelected = tier.id === selected;
        const tone = tier.tone ?? "neutral";

        return (
          <button
            key={tier.id}
            onClick={() => handleSelect(tier.id)}
            className={cn(
              "w-full text-left transition-all duration-200 active:scale-[0.985] active:opacity-90",
              isSelected
                ? "bg-[#3863f6] rounded-2xl shadow-[0_4px_16px_rgba(56,99,246,0.22)]"
                : "bg-transparent rounded-xl border border-[#efefef] hover:border-[#e0e2e8]"
            )}
            style={{ padding: isSelected ? "16px 20px" : "11px 16px" }}
          >
            {/* Header row */}
            <div className="flex items-center gap-3">
              {/* Radio */}
              <span
                className={cn(
                  "shrink-0 rounded-full flex items-center justify-center",
                  isSelected
                    ? "w-5 h-5 border-[1.5px] border-white bg-white"
                    : "w-4 h-4 border border-[#dddee5] bg-transparent"
                )}
              >
                {isSelected && (
                  <span className="w-2 h-2 rounded-full bg-[#3863f6]" />
                )}
              </span>

              {/* Label */}
              <span
                className={cn(
                  "flex-1 text-[13px]",
                  isSelected
                    ? "text-white font-semibold"
                    : cn("font-medium", INACTIVE_TONE_TEXT[tone])
                )}
              >
                {tier.label}
              </span>

              {/* Value */}
              {tier.value !== undefined && (
                <span
                  className={cn(
                    "tabular-nums shrink-0",
                    isSelected
                      ? "text-[13px] font-semibold text-white/90"
                      : "text-[12px] text-[#c0c4cc]"
                  )}
                >
                  {tier.value}
                </span>
              )}
            </div>

            {/* Evidence bullets — selected tier only */}
            {isSelected && tier.evidence && tier.evidence.length > 0 && (
              <ul className="mt-3 pt-3 border-t border-white/15 space-y-2 animate-fade-in">
                {tier.evidence.slice(0, 3).map((item, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-[12.5px] text-white/72 leading-relaxed"
                  >
                    <span className="shrink-0 text-white/35 mt-[1px] text-[10px]">
                      ✓
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
                {tier.evidence.length > 3 && (
                  <li className="text-[11px] text-white/40 pl-[22px]">
                    and {tier.evidence.length - 3} more reason
                    {tier.evidence.length - 3 > 1 ? "s" : ""}
                  </li>
                )}
              </ul>
            )}
          </button>
        );
      })}

      {/* Confirm */}
      {showConfirm && selectedTier && onConfirm && (
        <button
          onClick={() => onConfirm(selected)}
          className="mt-2 w-full py-3 bg-[#0a102a] text-white rounded-full text-sm font-semibold hover:opacity-90 transition-opacity"
        >
          {confirmLabel ?? `Confirm — ${selectedTier.label} →`}
        </button>
      )}
    </div>
  );
}
