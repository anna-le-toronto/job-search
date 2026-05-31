import { CollapsibleRow } from "./ui/Details";
import { ScoreValue } from "./ui/Score";
import type { Rationale } from "@/lib/supabase/types";

export function CompanyIntel({
  companyScore,
  rationale,
}: {
  companyScore: number | null;
  rationale: Rationale | null;
}) {
  const intel = rationale?.company_intel;
  if (!intel) return null;

  return (
    <CollapsibleRow
      label="Company Intel"
      summary={
        <span className="flex flex-wrap items-center gap-2">
          <ScoreValue value={companyScore} size="sm" />
          <span className="text-muted hidden sm:inline">·</span>
          <span>{intel.tagline ?? "Details below"}</span>
        </span>
      }
    >
      <IntelBody intel={intel} />
    </CollapsibleRow>
  );
}

function IntelBody({ intel }: { intel: NonNullable<Rationale["company_intel"]> }) {
  const entries: Array<[string, unknown]> = [];
  if (intel.industry) entries.push(["Industry", intel.industry]);
  if (intel.scale) entries.push(["Scale", intel.scale]);
  if (intel.leadership) entries.push(["Leadership", intel.leadership]);
  (intel.notes ?? []).forEach((n, i) => entries.push([`Note ${i + 1}`, n]));

  return (
    <div className="space-y-3">
      {entries.length > 0 && (
        <dl className="grid grid-cols-[90px_1fr] md:grid-cols-[110px_1fr] gap-y-1.5 gap-x-3 text-[13px]">
          {entries.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted text-xs">{k}</dt>
              <dd className="text-fg">{String(v)}</dd>
            </div>
          ))}
        </dl>
      )}

      {intel.flags && intel.flags.length > 0 && (
        <div className="space-y-1.5">
          {intel.flags.map((f, i) => (
            <div
              key={i}
              className={
                "text-[12.5px] leading-relaxed px-2.5 py-1.5 rounded-md border-l-[3px] " +
                (f.tone === "green"
                  ? "bg-good/10 text-good border-good"
                  : f.tone === "red"
                    ? "bg-bad/10 text-bad border-bad"
                    : "bg-mid/10 text-mid border-mid")
              }
            >
              {f.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
