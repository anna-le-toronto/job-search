import type { BrandPosting, StatusLabel } from "./types";

/**
 * Hiring Momentum — a 0–100 explainable score summarizing how much
 * signal a brand is sending through its careers page. NOT a growth
 * score. Signals only.
 *
 * Inputs:
 *   - total live postings
 *   - relevant live postings (to the user's target roles)
 *   - deltas vs the previous snapshot
 *   - recency of postings (freshness)
 *
 * Components (each 0–100), then weighted-averaged.
 */

export interface MomentumInputs {
  totalPostings: number;
  relevantPostings: number;
  prevTotal?: number | null;
  prevRelevant?: number | null;
  /** ISO strings, optional. Postings without posted_at contribute neutrally. */
  postings?: BrandPosting[];
}

export interface MomentumBreakdown {
  momentum: number;        // 0-100 composite
  volume: number;          // 0-100 — based on live roles
  relevance: number;       // 0-100 — relevant share + absolute count
  delta: number;           // 0-100 — change vs previous scan
  freshness: number;       // 0-100 — recency of postings
}

export function computeMomentum(inp: MomentumInputs): MomentumBreakdown {
  const volume = scoreVolume(inp.totalPostings);
  const relevance = scoreRelevanceShare(inp.totalPostings, inp.relevantPostings);
  const delta = scoreDelta(
    inp.totalPostings,
    inp.prevTotal,
    inp.relevantPostings,
    inp.prevRelevant
  );
  const freshness = scoreFreshness(inp.postings ?? []);

  // Weighted blend. Relevance matters most to the user.
  const momentum = Math.round(
    relevance * 0.4 + volume * 0.25 + delta * 0.2 + freshness * 0.15
  );

  return {
    momentum: clamp(momentum),
    volume: Math.round(volume),
    relevance: Math.round(relevance),
    delta: Math.round(delta),
    freshness: Math.round(freshness),
  };
}

/** 0 roles → 0. 20+ roles → 100. Curve: sqrt-ish. */
function scoreVolume(total: number): number {
  if (total <= 0) return 0;
  return clamp(Math.round(Math.sqrt(total / 20) * 100));
}

/** Blend of relevant share and absolute relevant count. */
function scoreRelevanceShare(total: number, relevant: number): number {
  if (total <= 0) return 0;
  const share = relevant / total;                       // 0–1
  const absolute = Math.min(1, relevant / 5);           // 5+ relevant roles maxes
  return clamp(Math.round((share * 0.5 + absolute * 0.5) * 100));
}

/**
 * Delta baseline is 50 (neutral / no prior data).
 * +5 roles → ~85. +10 → ~100. −5 → ~15.
 * Relevant deltas are weighted 2× total deltas.
 */
function scoreDelta(
  total: number,
  prevTotal: number | null | undefined,
  relevant: number,
  prevRelevant: number | null | undefined
): number {
  if (prevTotal == null && prevRelevant == null) return 50;
  const dTotal = total - (prevTotal ?? total);
  const dRel = relevant - (prevRelevant ?? relevant);
  const combined = dTotal + dRel * 2;
  // map [-10 … +10] → [0 … 100]
  return clamp(Math.round(50 + combined * 5));
}

/** % of postings posted within the last 14 days, mapped 0–100. */
function scoreFreshness(postings: BrandPosting[]): number {
  if (postings.length === 0) return 50; // no data → neutral
  const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
  let dated = 0;
  let fresh = 0;
  for (const p of postings) {
    if (!p.posted_at) continue;
    dated++;
    const t = new Date(p.posted_at).getTime();
    if (!Number.isNaN(t) && t >= cutoff) fresh++;
  }
  if (dated === 0) return 50;
  return clamp(Math.round((fresh / dated) * 100));
}

export function statusLabel(input: {
  totalPostings: number;
  relevantPostings: number;
  deltaTotal: number;
  deltaRelevant: number;
  hasData: boolean;
}): StatusLabel {
  if (!input.hasData) return "No data";
  if (input.totalPostings === 0) return "Quiet";
  if (input.deltaTotal >= 3 || input.deltaRelevant >= 1) return "Growing";
  if (input.relevantPostings >= 1) return "Active";
  if (input.totalPostings >= 1) return "Mixed";
  return "Quiet";
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, n));
}
