import type { JobDashboardRow } from "@/lib/supabase/types";

/**
 * Editorial "this week's read" footer. Summarizes how many actionable roles
 * surfaced vs what got filtered out, similar to the prototype's closing note.
 */
export function FooterNote({ jobs }: { jobs: JobDashboardRow[] }) {
  const scored = jobs.filter(
    (j) => j.decision && j.decision !== "skip" && j.role_fit_score != null
  );
  const topPick = scored
    .slice()
    .sort((a, b) => (b.blended_score ?? 0) - (a.blended_score ?? 0))[0];
  const skipCount = jobs.filter((j) => j.decision === "skip").length;

  if (!topPick) return null;

  return (
    <div className="mt-7 text-muted text-[13px] leading-relaxed">
      <strong className="text-fg">This week&rsquo;s read:</strong>{" "}
      {scored.length === 1 ? (
        <>
          Only <strong>{topPick.company}</strong> deserves a real application
          ({(topPick.blended_score ?? 0).toFixed(1)} blended).
        </>
      ) : (
        <>
          {scored.length} roles cleared hard filters; top target is{" "}
          <strong>{topPick.company}</strong> (
          {(topPick.blended_score ?? 0).toFixed(1)} blended).
        </>
      )}{" "}
      {topPick.rationale?.credibility?.note &&
        topPick.rationale.credibility.tone !== "good" && (
          <>Interviews should double as your DD. </>
        )}
      {skipCount} roles filtered out as skip / near-miss. Saturday refresh
      pulls balanced batches from both Indeed and LinkedIn — the fingerprint
      layer dedupes cross-posted roles.
    </div>
  );
}
