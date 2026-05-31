import { NextResponse } from "next/server";
import { ingestJobs } from "@/lib/jobs/ingest";
import {
  fetchLinkedInJob,
  canonicalLinkedInUrl,
} from "@/lib/jobs/sources/linkedin";
import type { IncomingJob } from "@/lib/jobs/types";

/**
 * POST /api/refresh/linkedin
 *
 * Accepts an array of LinkedIn job URLs, fetches each one's public
 * JSON-LD (no login needed), transforms to IncomingJob, and runs through
 * the same ingest pipeline as /api/refresh. Dedup works across sources.
 *
 * Auth: Bearer token matching REFRESH_API_SECRET.
 *
 * Body:
 *   { "urls": ["https://www.linkedin.com/jobs/view/3999999999", ...] }
 *
 * Response:
 *   {
 *     run_id, new, updated, duplicates, total, jobs: [...],
 *     errors: [{ url, error }]  // present only if some failed
 *   }
 *
 * Notes:
 * - Fetches sequentially with a 500ms gap to be polite.
 * - Ingested jobs arrive WITHOUT scoring (no decision / scores). They'll
 *   land in the DB for the user to score later via the normal weekly
 *   Claude Code workflow.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

const DELAY_MS = 500;

export async function POST(req: Request) {
  const secret = process.env.REFRESH_API_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Server misconfigured: REFRESH_API_SECRET not set" },
      { status: 500 }
    );
  }
  const token = (req.headers.get("authorization") ?? "").replace(
    /^Bearer\s+/i,
    ""
  );
  if (token !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Expected an object body" }, { status: 400 });
  }
  const payload = body as { urls?: unknown };
  if (!Array.isArray(payload.urls) || payload.urls.length === 0) {
    return NextResponse.json(
      { error: "Body must include a non-empty `urls` array" },
      { status: 400 }
    );
  }

  // Validate each URL and reject non-LinkedIn up front
  const cleanUrls: string[] = [];
  const bad: Array<{ url: string; error: string }> = [];
  for (const raw of payload.urls) {
    if (typeof raw !== "string") {
      bad.push({ url: String(raw), error: "Not a string" });
      continue;
    }
    const canonical = canonicalLinkedInUrl(raw);
    if (!canonical) {
      bad.push({ url: raw, error: "Not a LinkedIn /jobs/view/ URL" });
      continue;
    }
    cleanUrls.push(canonical);
  }

  if (cleanUrls.length === 0) {
    return NextResponse.json(
      { error: "No valid LinkedIn job URLs provided", errors: bad },
      { status: 400 }
    );
  }

  const jobs: IncomingJob[] = [];
  const errors = [...bad];

  for (const url of cleanUrls) {
    try {
      const job = await fetchLinkedInJob(url);
      if (job) jobs.push(job);
      else errors.push({ url, error: "No JobPosting in JSON-LD" });
    } catch (e) {
      errors.push({
        url,
        error: e instanceof Error ? e.message : String(e),
      });
    }
    // Small gap between requests
    await new Promise((r) => setTimeout(r, DELAY_MS));
  }

  if (jobs.length === 0) {
    return NextResponse.json(
      { error: "No jobs successfully parsed", errors },
      { status: 502 }
    );
  }

  try {
    const result = await ingestJobs(jobs, { source: "linkedin" });
    return NextResponse.json({
      ...result,
      ...(errors.length > 0 ? { errors } : {}),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e), errors },
      { status: 500 }
    );
  }
}
