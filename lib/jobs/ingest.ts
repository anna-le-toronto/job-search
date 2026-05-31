import "server-only";
import { after } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { computeFingerprint } from "@/lib/jobs/fingerprint";
import type { IncomingJob, IngestResult } from "@/lib/jobs/types";
import type { Decision } from "@/lib/supabase/types";
import { scheduleJdBackfill } from "@/lib/jobs/jd-backfill";

/**
 * Decisions that reach the History section (decision !== "skip").
 * We only persist the cached JD for these — skipped/rejected jobs aren't
 * worth the storage since they never surface in History and the user's
 * Archive link originates there.
 */
const HISTORY_ELIGIBLE: ReadonlySet<Decision> = new Set([
  "apply_now",
  "apply_week",
  "low_effort_rep",
  "verify_first",
]);

/**
 * Resolve the effective decision for a job: prefer the decision in this
 * payload, fall back to the decision already persisted for this job.
 * If neither is known, we err on the side of *keeping* any provided JD —
 * a JD-only refresh (no scoring) should never accidentally nuke cached
 * data for a previously-scored history-eligible role.
 */
function shouldCacheJd(
  job: IncomingJob,
  existingDecision: Decision | null
): boolean {
  const d = job.score?.decision ?? existingDecision;
  if (!d) return true; // unknown → preserve
  return HISTORY_ELIGIBLE.has(d);
}

/**
 * Strip the `description` field from raw_payload when this job isn't
 * history-eligible. Preserves other raw_payload keys (future-proof).
 */
function sanitizedRawPayload(
  job: IncomingJob,
  existingDecision: Decision | null
): Record<string, unknown> | null {
  if (!job.raw_payload) return null;
  if (shouldCacheJd(job, existingDecision)) return job.raw_payload;
  const clone = { ...job.raw_payload };
  delete clone.description;
  return Object.keys(clone).length > 0 ? clone : null;
}

async function lookupExistingDecision(jobId: string): Promise<Decision | null> {
  const supabase = getSupabaseServer();
  const { data } = await supabase
    .from("job_scores_latest")
    .select("decision")
    .eq("job_id", jobId)
    .maybeSingle();
  return (data?.decision as Decision | null) ?? null;
}

/**
 * Fire-and-forget Wayback Machine archive save.
 * Runs via `after()` so it executes post-response and doesn't block the ingest.
 * Silent on errors — best-effort only.
 */
function scheduleWaybackArchive(sourceUrl: string | null | undefined) {
  if (!sourceUrl) return;
  after(async () => {
    try {
      const controller = new AbortController();
      // Wayback saves can take ~60s; cap at 30s and move on.
      const timeoutId = setTimeout(() => controller.abort(), 30_000);
      await fetch(`https://web.archive.org/save/${sourceUrl}`, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: { "User-Agent": "indeed-search-app (personal archive)" },
      }).catch(() => undefined);
      clearTimeout(timeoutId);
    } catch {
      // noop — archival is best-effort
    }
  });
}

/**
 * Ingest a batch of jobs through the dedup pipeline.
 *
 * For each incoming job:
 *   1. Compute fingerprint (normalized title/company/location + canonical URL).
 *   2. UPSERT on (fingerprint):
 *        - On insert: first_seen_at = now, last_seen_at = now
 *        - On conflict: last_seen_at = now; overwrite fields where the new
 *          value is non-empty (so we pick up a fresh salary disclosure etc.)
 *   3. If the caller provided a score, append a new job_scores row.
 *
 * All counts land in a refresh_runs row.
 *
 * A job is "new" if we inserted; "updated" if we matched an existing fingerprint
 * AND had a meaningfully newer payload; "duplicate" if we matched and had
 * nothing new to add.
 */
export async function ingestJobs(
  incoming: IncomingJob[],
  opts: { source?: string } = {}
): Promise<IngestResult> {
  const supabase = getSupabaseServer();
  const source = opts.source ?? "indeed";
  const now = new Date().toISOString();

  // Start a refresh run row so we have something to report against.
  const { data: runRow, error: runErr } = await supabase
    .from("refresh_runs")
    .insert({ source, started_at: now, status: "running" })
    .select("id")
    .single();
  if (runErr || !runRow) {
    throw new Error(`Failed to create refresh_runs row: ${runErr?.message}`);
  }
  const run_id = runRow.id as string;

  let newCount = 0;
  let updatedCount = 0;
  let duplicateCount = 0;
  const jobs: IngestResult["jobs"] = [];

  try {
    for (const job of incoming) {
      const fp = computeFingerprint({
        title: job.title,
        company: job.company,
        location: job.location ?? undefined,
        source_url: job.source_url ?? undefined,
        canonical_url: job.canonical_url ?? undefined,
      });

      // Primary lookup: by fingerprint (normalized title+company+location+url hash).
      let { data: existing } = await supabase
        .from("jobs")
        .select(
          "id,title,company,location,salary_text,posted_at,last_seen_at,raw_payload"
        )
        .eq("fingerprint", fp.fingerprint)
        .maybeSingle();

      // Secondary lookup: by canonical_url when fingerprint missed.
      // Catches cases where the same job was ingested with a different location
      // string (e.g. "Toronto, ON (Remote Canada)" vs "Toronto, Ontario, Canada")
      // producing a different fingerprint but pointing to the same posting.
      if (!existing && fp.canonical_url) {
        const { data: byUrl } = await supabase
          .from("jobs")
          .select(
            "id,title,company,location,salary_text,posted_at,last_seen_at,raw_payload"
          )
          .eq("canonical_url", fp.canonical_url)
          .maybeSingle();
        if (byUrl) existing = byUrl;
      }

      if (!existing) {
        // Insert new. The DB-level unique index on canonical_url acts as a
        // last-resort guard — if a race or edge-case slips through the lookup
        // above, Postgres will reject the insert rather than create a duplicate.
        const { data: inserted, error: insertErr } = await supabase
          .from("jobs")
          .insert({
            external_job_id: job.external_job_id ?? null,
            source: job.source ?? source,
            source_url: job.source_url ?? null,
            canonical_url: fp.canonical_url || null,
            title: job.title,
            company: job.company,
            location: job.location ?? null,
            salary_text: job.salary_text ?? null,
            posted_at: job.posted_at ?? null,
            first_seen_at: now,
            last_seen_at: now,
            fingerprint: fp.fingerprint,
            // First ingest — no existing decision yet, use the incoming one.
            raw_payload: sanitizedRawPayload(job, null),
            is_active: true,
          })
          .select("id")
          .single();

        if (insertErr) {
          // Unique constraint violation on canonical_url or fingerprint means
          // another row already exists — treat as duplicate rather than crashing.
          const isUniqueViolation = insertErr.code === "23505";
          if (isUniqueViolation) {
            duplicateCount++;
            jobs.push({ fingerprint: fp.fingerprint, job_id: "", status: "duplicate" });
            continue;
          }
          throw new Error(
            `Insert failed for "${job.title} @ ${job.company}": ${insertErr.message}`
          );
        }
        if (!inserted) {
          throw new Error(`Insert returned no row for "${job.title} @ ${job.company}"`);
        }

        newCount++;
        jobs.push({ fingerprint: fp.fingerprint, job_id: inserted.id, status: "new" });
        await writeScoreIfProvided(inserted.id, job);
        scheduleJdBackfill(inserted.id, job, 0);
        scheduleWaybackArchive(job.source_url);
        continue;
      }

      // Existing. Decide whether this is an "update" or a "duplicate".
      const improved = hasMeaningfulUpdate(existing, job);
      // Look up the effective decision (incoming wins, falls back to DB).
      const existingDecision = await lookupExistingDecision(existing.id);
      const patch: Record<string, unknown> = { last_seen_at: now };
      if (improved.title) patch.title = job.title;
      if (improved.salary) patch.salary_text = job.salary_text;
      if (improved.posted) patch.posted_at = job.posted_at;
      if (improved.location) patch.location = job.location;
      if (improved.raw_payload)
        patch.raw_payload = sanitizedRawPayload(job, existingDecision);

      // Self-heal: if this job's effective decision is skip-tier but we
      // still have a cached description, clear it.
      const existingHasCachedJd =
        typeof existing.raw_payload?.description === "string" &&
        (existing.raw_payload.description as string).length > 0;
      if (existingHasCachedJd && !shouldCacheJd(job, existingDecision)) {
        patch.raw_payload = sanitizedRawPayload(job, existingDecision) ?? null;
      }

      const { error: updateErr } = await supabase
        .from("jobs")
        .update(patch)
        .eq("id", existing.id);

      if (updateErr) {
        throw new Error(
          `Update failed for "${job.title} @ ${job.company}": ${updateErr.message}`
        );
      }

      const anyImproved =
        improved.title ||
        improved.salary ||
        improved.posted ||
        improved.location ||
        improved.raw_payload;
      if (anyImproved) {
        updatedCount++;
        jobs.push({ fingerprint: fp.fingerprint, job_id: existing.id, status: "updated" });
      } else {
        duplicateCount++;
        jobs.push({
          fingerprint: fp.fingerprint,
          job_id: existing.id,
          status: "duplicate",
        });
      }
      await writeScoreIfProvided(existing.id, job);
      const existingDescLen =
        typeof existing.raw_payload?.description === "string"
          ? (existing.raw_payload.description as string).length
          : 0;
      scheduleJdBackfill(existing.id, job, existingDescLen);
    }

    // Close the run row.
    await supabase
      .from("refresh_runs")
      .update({
        completed_at: new Date().toISOString(),
        status: "succeeded",
        new_jobs_count: newCount,
        updated_jobs_count: updatedCount,
        duplicate_jobs_count: duplicateCount,
      })
      .eq("id", run_id);

    return {
      run_id,
      new: newCount,
      updated: updatedCount,
      duplicates: duplicateCount,
      total: incoming.length,
      jobs,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await supabase
      .from("refresh_runs")
      .update({
        completed_at: new Date().toISOString(),
        status: "failed",
        new_jobs_count: newCount,
        updated_jobs_count: updatedCount,
        duplicate_jobs_count: duplicateCount,
        error_message: message,
      })
      .eq("id", run_id);
    throw err;
  }
}

interface ExistingShape {
  id: string;
  title: string;
  company: string;
  location: string | null;
  salary_text: string | null;
  posted_at: string | null;
  last_seen_at: string;
  raw_payload: Record<string, unknown> | null;
}

function hasMeaningfulUpdate(
  existing: ExistingShape,
  incoming: IncomingJob
): {
  title: boolean;
  salary: boolean;
  posted: boolean;
  location: boolean;
  raw_payload: boolean;
} {
  const incomingDesc =
    typeof incoming.raw_payload?.description === "string"
      ? (incoming.raw_payload.description as string)
      : "";
  const existingDesc =
    typeof existing.raw_payload?.description === "string"
      ? (existing.raw_payload.description as string)
      : "";
  return {
    title: !!incoming.title && incoming.title !== existing.title,
    salary:
      !!incoming.salary_text &&
      incoming.salary_text !== (existing.salary_text ?? ""),
    posted:
      !!incoming.posted_at &&
      (!existing.posted_at ||
        Date.parse(incoming.posted_at) > Date.parse(existing.posted_at)),
    location:
      !!incoming.location && incoming.location !== (existing.location ?? ""),
    // raw_payload: only overwrite if the incoming has a usefully-longer JD.
    raw_payload: incomingDesc.length > existingDesc.length + 50,
  };
}

async function writeScoreIfProvided(jobId: string, job: IncomingJob) {
  if (!job.score) return;
  const supabase = getSupabaseServer();
  await supabase.from("job_scores").insert({
    job_id: jobId,
    role_fit_score: job.score.role_fit_score ?? null,
    company_score: job.score.company_score ?? null,
    blended_score: job.score.blended_score ?? null,
    decision: job.score.decision ?? null,
    effort_level: job.score.effort_level ?? null,
    roi_level: job.score.roi_level ?? null,
    rationale: job.score.rationale ?? null,
  });
}
