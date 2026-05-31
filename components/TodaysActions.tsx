/**
 * "Today's Actions" block. Derived from the highest-value scored roles so
 * it adapts to whatever the latest refresh produced.
 */

import Link from "next/link";
import type { JobDashboardRow } from "@/lib/supabase/types";
import { decisionLook } from "./ui/Badge";

/** Map a decision to the tab where its scored card lives. */
function decisionTab(d: JobDashboardRow["decision"]): "apply" | "low" | "skip" {
  if (d === "apply_now" || d === "apply_week") return "apply";
  if (d === "low_effort_rep" || d === "verify_first") return "low";
  return "skip";
}

export function TodaysActions({ jobs }: { jobs: JobDashboardRow[] }) {
  const actions = buildActions(jobs);
  if (actions.length === 0) return null;

  return (
    <section className="rounded-2xl p-4 md:p-5 mb-6 border border-[#e8e8e8] bg-white shadow-none">
      <h2 className="text-[10px] uppercase tracking-[0.12em] font-semibold text-muted mb-3">
        Today&rsquo;s Actions
      </h2>
      <ol className="list-decimal pl-6 space-y-2.5 text-[13px] md:text-sm">
        {actions.map((a, i) => (
          <li key={i} className="text-fg">
            <span className="inline-block bg-[#3863f6] text-white text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full mr-2 align-middle">
              {a.when}
            </span>
            {a.href ? (
              <Link
                href={a.href}
                prefetch={false}
                title="View scored details"
                className="group [&_strong]:text-[#3863f6] [&_strong]:underline [&_strong]:decoration-[#3863f6]/40 [&_strong]:underline-offset-[3px] [&_strong]:hover:decoration-[#3863f6]/80"
              >
                {a.text}
              </Link>
            ) : (
              <span>{a.text}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function buildActions(
  jobs: JobDashboardRow[]
): Array<{ when: string; text: React.ReactNode; href?: string }> {
  const out: Array<{ when: string; text: React.ReactNode; href?: string }> = [];

  const applyNow = jobs.filter(
    (j) => j.decision === "apply_now" || j.decision === "apply_week"
  );
  const verify = jobs.filter((j) => j.decision === "verify_first");
  const reps = jobs.filter((j) => j.decision === "low_effort_rep");

  for (const j of applyNow.slice(0, 2)) {
    out.push({
      when: "Today",
      href: `/?tab=${decisionTab(j.decision)}#job-${j.id}`,
      text: (
        <>
          <strong>
            Apply to {j.company} — {j.title}.
          </strong>{" "}
          {j.decision === "apply_week"
            ? "Role fit is strong; use first-round interviews as your own culture DD."
            : "High-fit role, move quickly."}{" "}
          <span className="text-muted">
            ({decisionLook(j.decision!).label})
          </span>
        </>
      ),
    });
  }

  for (const j of verify.slice(0, 1)) {
    out.push({
      when: "Before applying",
      href: `/?tab=${decisionTab(j.decision)}#job-${j.id}`,
      text: (
        <>
          <strong>Verify {j.company} is actively hiring.</strong> Check the
          hiring manager&rsquo;s LinkedIn activity before investing in a
          tailored app.
        </>
      ),
    });
  }

  for (const j of reps.slice(0, 1)) {
    out.push({
      when: "If low effort",
      href: `/?tab=${decisionTab(j.decision)}#job-${j.id}`,
      text: (
        <>
          <strong>
            {j.company} — {j.title}.
          </strong>{" "}
          Worth a practice rep if the company passes a sanity check.
        </>
      ),
    });
  }

  out.push({
    when: "Next refresh",
    text: (
      <>
        Run balanced Indeed + LinkedIn passes. Aim for a roughly equal, modest
        number from each source so the dedup layer can surface cross-posted
        roles cleanly.
      </>
    ),
  });

  return out;
}
