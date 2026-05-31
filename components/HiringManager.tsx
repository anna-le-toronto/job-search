import { CollapsibleRow } from "./ui/Details";
import type { Rationale } from "@/lib/supabase/types";

export function HiringManager({ rationale }: { rationale: Rationale | null }) {
  const hm = rationale?.hiring_manager;
  if (!hm) return null;

  const summaryBits: string[] = [];
  if (hm.reports_to) summaryBits.push(`Reports to ${hm.reports_to}`);
  if (hm.ceo_name) summaryBits.push(`CEO ${hm.ceo_name}`);
  summaryBits.push("LinkedIn search recommended");

  return (
    <CollapsibleRow label="Hiring Manager" summary={summaryBits.join(" · ")}>
      <div className="space-y-3 text-[13px]">
        <dl className="grid grid-cols-[100px_1fr] md:grid-cols-[110px_1fr] gap-y-1.5 gap-x-3">
          {hm.reports_to && (
            <>
              <dt className="text-muted text-xs">Reports to</dt>
              <dd className="text-fg">{hm.reports_to}</dd>
            </>
          )}
          {hm.ceo_name && (
            <>
              <dt className="text-muted text-xs">Company CEO</dt>
              <dd className="text-fg">{hm.ceo_name}</dd>
            </>
          )}
          {hm.linkedin_search_url && (
            <>
              <dt className="text-muted text-xs">Find on LinkedIn</dt>
              <dd>
                <a
                  href={hm.linkedin_search_url}
                  target="_blank"
                  rel="noopener"
                  className="text-accent font-semibold hover:underline"
                >
                  Search →
                </a>
              </dd>
            </>
          )}
        </dl>

        {hm.dd_checklist && hm.dd_checklist.length > 0 && (
          <div className="bg-panel-2 border-l-[3px] border-accent rounded-r-md px-3 py-2">
            <div className="font-semibold text-fg text-[12.5px] mb-1">
              DD checklist before applying:
            </div>
            <ul className="list-disc pl-5 text-[12.5px] text-muted space-y-0.5">
              {hm.dd_checklist.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </CollapsibleRow>
  );
}
