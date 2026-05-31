import Link from "next/link";
import { notFound } from "next/navigation";
import { getSupabaseServerOrNull } from "@/lib/supabase/server";
import type { JobRow } from "@/lib/supabase/types";
import { sourceLabel } from "@/components/ui/sources";

/**
 * Self-hosted archive view for a single job.
 * External archivers (Wayback, archive.today) can't reliably save Indeed or
 * LinkedIn postings — bot detection, login walls, redirects. So we render
 * the cached JD text we captured at ingest time, here.
 *
 * Route: /archive/<job.id>
 */

export const dynamic = "force-dynamic";

export default async function ArchivePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = getSupabaseServerOrNull();
  if (!supabase) notFound();

  const { data, error } = await supabase
    .from("jobs")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) notFound();
  const job = data as JobRow;
  const description =
    typeof job.raw_payload?.description === "string"
      ? (job.raw_payload.description as string)
      : null;

  return (
    <main className="max-w-[820px] mx-auto px-4 md:px-5 py-7 md:py-8 pb-20">
      <Link
        href="/"
        className="text-muted text-xs hover:text-accent transition-colors"
      >
        ← Back to dashboard
      </Link>

      <header className="mt-4 pb-5 border-b border-line">
        <div className="text-[11px] uppercase tracking-wider text-muted font-semibold">
          Archive · self-hosted snapshot
        </div>
        <h1 className="text-xl md:text-2xl font-semibold mt-1">{job.title}</h1>
        <div className="text-muted text-[13px] mt-1">{job.company}</div>
        <div className="mt-3 text-[13px] text-muted flex flex-wrap gap-x-4 gap-y-1">
          {job.location && <span>{job.location}</span>}
          {job.salary_text && <span>{job.salary_text}</span>}
          {job.posted_at && (
            <span>Posted {new Date(job.posted_at).toLocaleDateString()}</span>
          )}
          <span>First seen {fmtDate(job.first_seen_at)}</span>
          <span>Last seen {fmtDate(job.last_seen_at)}</span>
        </div>
        {job.source_url && (
          <div className="mt-4 text-xs text-muted">
            Original URL (may be expired):{" "}
            <a
              href={job.source_url}
              target="_blank"
              rel="noopener"
              className="text-accent hover:underline break-all"
            >
              {job.source_url}
            </a>
          </div>
        )}
      </header>

      {description ? (
        <article className="mt-6 bg-panel border border-line rounded-xl p-5 md:p-6">
          <div className="text-[11px] uppercase tracking-wider text-muted font-semibold mb-3">
            Job Description · {description.length.toLocaleString()} chars ·
            cached from {sourceLabel(job.source)} on {fmtDate(job.first_seen_at)}
          </div>
          <div className="text-[14px] leading-relaxed whitespace-pre-wrap">
            {description}
          </div>
        </article>
      ) : (
        <section className="mt-6 bg-panel border border-line rounded-xl p-6 md:p-8 text-center">
          <h2 className="text-base font-semibold">No cached description</h2>
          <p className="text-muted text-sm mt-2 max-w-md mx-auto">
            We haven&rsquo;t captured the JD text for this posting — it was
            added before the cache was wired up, or the upstream scorer
            didn&rsquo;t include one.{" "}
            {job.source_url && (
              <>
                Try the{" "}
                <a
                  href={job.source_url}
                  target="_blank"
                  rel="noopener"
                  className="text-accent hover:underline"
                >
                  original {sourceLabel(job.source)} link
                </a>
                .
              </>
            )}
          </p>
        </section>
      )}
    </main>
  );
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
