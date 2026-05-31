"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "./ui/cn";

export type HistoryFilter =
  | "all"
  | "new"
  | "applied"
  | "interviewing"
  | "skipped";

const FILTERS: Array<{ value: HistoryFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "new", label: "New this week" },
  { value: "applied", label: "Applied" },
  { value: "interviewing", label: "Interviewing" },
  { value: "skipped", label: "Skipped" },
];

export function FilterBar() {
  const router = useRouter();
  const params = useSearchParams();
  const current = (params.get("f") ?? "all") as HistoryFilter;

  function setFilter(v: HistoryFilter) {
    const next = new URLSearchParams(params.toString());
    if (v === "all") next.delete("f");
    else next.set("f", v);
    router.replace("?" + next.toString(), { scroll: false });
  }

  return (
    <div className="flex flex-wrap gap-1.5 mb-3">
      {FILTERS.map((f) => (
        <button
          key={f.value}
          type="button"
          onClick={() => setFilter(f.value)}
          className={cn(
            "px-3 py-1.5 rounded-full text-xs border transition",
            current === f.value
              ? "bg-[#3863f6] text-white border-[#3863f6]"
              : "bg-white border-[#e8e8e8] text-[#7a8199] hover:bg-[#f4f4f4]"
          )}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}
