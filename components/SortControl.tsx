"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "./ui/cn";

export type SortKey = "score" | "date";

const SORTS: Array<{ value: SortKey; label: string }> = [
  { value: "score", label: "Score" },
  { value: "date", label: "Date posted" },
];

export function SortControl() {
  const router = useRouter();
  const params = useSearchParams();
  const current = (params.get("s") ?? "score") as SortKey;

  function setSort(v: SortKey) {
    const next = new URLSearchParams(params.toString());
    if (v === "score") next.delete("s");
    else next.set("s", v);
    router.replace("?" + next.toString(), { scroll: false });
  }

  return (
    <div className="flex items-center gap-2 mb-4">
      <span className="text-[11px] uppercase tracking-wider text-muted font-semibold">
        Sort:
      </span>
      <div className="flex gap-1.5">
        {SORTS.map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => setSort(s.value)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs border transition",
              current === s.value
                ? "bg-accent/20 text-accent border-accent/40"
                : "bg-panel-3 text-muted border-line hover:text-fg"
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
