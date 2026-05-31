import { cn } from "./cn";
import type { Decision } from "@/lib/supabase/types";

/** Decision pill (matches prototype color semantics). */
export function DecisionBadge({ decision }: { decision: Decision | null }) {
  if (!decision) return null;
  const { label, cls } = decisionLook(decision);
  return (
    <span
      className={cn(
        "inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border",
        cls
      )}
    >
      {label}
    </span>
  );
}

export function decisionLook(decision: Decision): {
  label: string;
  cls: string;
} {
  switch (decision) {
    case "apply_now":
      return { label: "Apply Now", cls: "bg-[#e8f2ec] text-[#1a7a4a] border-[#1a7a4a]/30" };
    case "apply_week":
      return {
        label: "Apply — DD First",
        cls: "bg-[#e8effe] text-[#3863f6] border-[#3863f6]/30",
      };
    case "low_effort_rep":
      return {
        label: "Low-Effort Rep",
        cls: "bg-[#fdf6e8] text-[#b87000] border-[#b87000]/30",
      };
    case "verify_first":
      return {
        label: "Verify First",
        cls: "bg-[#fdf6e8] text-[#b87000] border-[#b87000]/30",
      };
    case "skip":
      return { label: "Skip", cls: "bg-[#fce8e8] text-[#c44040] border-[#c44040]/30" };
  }
}

/** Small key:value chip used for Effort/ROI etc. */
export function Chip({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value?: string;
  tone?: "neutral" | "good" | "mid" | "bad";
}) {
  return (
    <span className="inline-flex items-center gap-1.5 bg-[#f4f4f4] border border-[#e8e8e8] rounded-full px-2.5 py-1 text-xs text-[#7a8199]">
      {label}
      {value && (
        <strong
          className={cn(
            "font-semibold",
            tone === "good" && "text-good",
            tone === "mid" && "text-mid",
            tone === "bad" && "text-bad",
            tone === "neutral" && "text-fg"
          )}
        >
          {value}
        </strong>
      )}
    </span>
  );
}

export function effortTone(level: string | null | undefined) {
  if (level === "low") return "good" as const;
  if (level === "medium") return "mid" as const;
  if (level === "high") return "bad" as const;
  return "neutral" as const;
}

export function roiTone(level: string | null | undefined) {
  if (level === "high") return "good" as const;
  if (level === "medium") return "mid" as const;
  if (level === "low") return "bad" as const;
  return "neutral" as const;
}
