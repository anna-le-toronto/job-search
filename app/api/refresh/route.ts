import { NextResponse } from "next/server";
import { ingestJobs } from "@/lib/jobs/ingest";
import type { IncomingJob } from "@/lib/jobs/types";

/**
 * POST /api/refresh
 *
 * Accepts a batch of parsed job payloads. Claude Code (or any upstream)
 * is responsible for producing these — the endpoint stays source-agnostic.
 *
 * Auth: a shared secret in the `Authorization` header (`Bearer <secret>`).
 * Set REFRESH_API_SECRET in your env to enable.
 *
 * Request body:
 * {
 *   "jobs": IncomingJob[],
 *   "source"?: "indeed"
 * }
 *
 * Response:
 * {
 *   "run_id": "...",
 *   "new": 3,
 *   "updated": 1,
 *   "duplicates": 6,
 *   "total": 10,
 *   "jobs": [{ fingerprint, job_id, status }, ...]
 * }
 */
export const runtime = "nodejs";

export async function POST(req: Request) {
  const secret = process.env.REFRESH_API_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Server misconfigured: REFRESH_API_SECRET not set" },
      { status: 500 }
    );
  }
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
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
  const payload = body as { jobs?: unknown; source?: unknown };
  if (!Array.isArray(payload.jobs)) {
    return NextResponse.json(
      { error: "Body must include a `jobs` array" },
      { status: 400 }
    );
  }
  const jobs = payload.jobs as IncomingJob[];
  for (const j of jobs) {
    if (!j || typeof j !== "object" || typeof j.title !== "string" || typeof j.company !== "string") {
      return NextResponse.json(
        { error: "Each job must have at least { title, company } as strings" },
        { status: 400 }
      );
    }
  }
  const source = typeof payload.source === "string" ? payload.source : "indeed";

  try {
    const result = await ingestJobs(jobs, { source });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
