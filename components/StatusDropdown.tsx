"use client";

import { useTransition, useState } from "react";
import { updateStatus } from "@/app/actions";
import type { PipelineStatusValue } from "@/lib/supabase/types";

const OPTIONS: Array<{ value: PipelineStatusValue; label: string }> = [
  { value: "not_applied", label: "Not Applied" },
  { value: "applied", label: "Applied" },
  { value: "screening", label: "Screening" },
  { value: "interviewing", label: "Interviewing" },
  { value: "offer", label: "Offer" },
  { value: "rejected", label: "Rejected" },
  { value: "passed", label: "Passed" },
];

export function StatusDropdown({
  jobId,
  initialStatus,
}: {
  jobId: string;
  initialStatus: PipelineStatusValue;
}) {
  const [value, setValue] = useState<PipelineStatusValue>(initialStatus);
  const [isPending, startTransition] = useTransition();

  function onChange(next: PipelineStatusValue) {
    setValue(next);
    startTransition(async () => {
      try {
        await updateStatus(jobId, next);
      } catch (err) {
        console.error(err);
        // Revert on error.
        setValue(initialStatus);
      }
    });
  }

  return (
    <select
      value={value}
      disabled={isPending}
      onChange={(e) => onChange(e.target.value as PipelineStatusValue)}
      className="w-full"
      aria-label="Pipeline status"
    >
      {OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export const STATUS_LABELS: Record<PipelineStatusValue, string> = OPTIONS.reduce(
  (acc, o) => {
    acc[o.value] = o.label;
    return acc;
  },
  {} as Record<PipelineStatusValue, string>
);
