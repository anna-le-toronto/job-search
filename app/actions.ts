"use server";

import { revalidatePath } from "next/cache";
import { setPipelineStatus } from "@/lib/jobs/queries";
import { setBrandWatchlist } from "@/lib/brands/queries";
import type { PipelineStatusValue } from "@/lib/supabase/types";

const ALLOWED: PipelineStatusValue[] = [
  "not_applied",
  "applied",
  "screening",
  "interviewing",
  "offer",
  "rejected",
  "passed",
];

export async function updateStatus(jobId: string, status: string) {
  if (!ALLOWED.includes(status as PipelineStatusValue)) {
    throw new Error(`Invalid status: ${status}`);
  }
  await setPipelineStatus(jobId, status as PipelineStatusValue);
  revalidatePath("/");
}

export async function toggleBrandWatchlist(slug: string, watchlist: boolean) {
  await setBrandWatchlist(slug, watchlist);
  revalidatePath("/");
}
