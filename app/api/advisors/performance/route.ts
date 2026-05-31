import { NextResponse } from "next/server";
import { getSupabaseServerOrNull } from "@/lib/supabase/server";
import { USER_PROFILE } from "@/lib/user-profile";

/**
 * POST /api/advisors/performance
 *
 * Accepts a list of job IDs, fetches their full data (including JD description
 * from raw_payload), and streams a Claude-powered competitive intelligence
 * analysis back as SSE.
 *
 * The Performance Advisor analyzes what companies are emphasizing in their
 * Director/VP-level ecommerce postings and translates those signals into
 * actionable development priorities for Michael at Greenhouse Juice.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "ANTHROPIC_API_KEY not configured. Add it to .env.local and your Vercel project environment variables.",
      },
      { status: 500 }
    );
  }

  let body: { jobIds?: string[] } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const jobIds = body.jobIds ?? [];
  if (jobIds.length === 0) {
    return NextResponse.json(
      { error: "Provide at least one job ID" },
      { status: 400 }
    );
  }
  if (jobIds.length > 15) {
    return NextResponse.json(
      { error: "Maximum 15 jobs per analysis" },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServerOrNull();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database not configured" },
      { status: 500 }
    );
  }

  const { data: jobs, error } = await supabase
    .from("jobs_dashboard")
    .select("*")
    .in("id", jobIds);

  if (error || !jobs?.length) {
    return NextResponse.json(
      { error: error?.message ?? "No jobs found for those IDs" },
      { status: 500 }
    );
  }

  // Build per-job summaries — pull description from raw_payload
  const jobSummaries = jobs
    .map((j) => {
      const payload = j.raw_payload as Record<string, unknown> | null;
      const description =
        typeof payload?.description === "string" ? payload.description : "";
      const descTruncated =
        description.length > 2500
          ? description.slice(0, 2500) + "\n[...truncated]"
          : description;

      const lines = [
        `### ${j.title} — ${j.company}`,
        `Location: ${j.location ?? "Not specified"}`,
        j.salary_text ? `Salary: ${j.salary_text}` : null,
        j.blended_score != null
          ? `Score: ${j.blended_score}/10 (${j.decision})`
          : null,
        "",
        descTruncated || "(No job description available)",
      ]
        .filter((l) => l !== null)
        .join("\n");

      return lines;
    })
    .join("\n\n---\n\n");

  const system = `You are a competitive intelligence and professional development advisor for ${USER_PROFILE.name}, ${USER_PROFILE.currentRole} at ${USER_PROFILE.currentCompany} — ${USER_PROFILE.companyDescription}.

Your job: analyze job postings from peer companies hiring ${USER_PROFILE.targetRoles}. Extract what these companies are emphasizing, prioritizing, and investing in. Then translate those signals into concrete professional development recommendations for ${USER_PROFILE.name} at ${USER_PROFILE.currentCompany}.

Frame this as: "Here's what best-in-class companies are building for. Here's what that means for you."

Style guidelines:
- Direct, specific, no fluff
- Reference actual language/signals from the postings
- Make the ${USER_PROFILE.currentCompany} recommendations concrete and actionable
- Use clear section headers
- Bullets for lists, prose for synthesis`;

  const user = `Analyze these ${jobs.length} job posting${jobs.length > 1 ? "s" : ""} and produce a performance intelligence report.

${jobSummaries}

---

Structure your response as follows:

## What Each Company Is Emphasizing

For each posting, 3–5 bullets on what this company is clearly prioritizing — based on requirements weight, language emphasis, and scope signals. Be specific (e.g. "owned email/SMS channel vs. paid acquisition" or "full-stack attribution, not just last-click").

## Cross-Company Patterns

What capabilities, tools, or mindsets appear across multiple postings? What does the collective signal tell us about where this type of role is heading? Keep this tight — 4–6 strong patterns only.

## What ${USER_PROFILE.name} Should Build at ${USER_PROFILE.currentCompany}

Translate the market signals into specific priorities for ${USER_PROFILE.name}'s role right now. For each recommendation: what to build, why it matters based on what you saw in the postings, and what success looks like. Be direct — these should read like a coach's brief, not consulting jargon.`;

  // Call Anthropic API with streaming
  const anthropicResponse = await fetch(
    "https://api.anthropic.com/v1/messages",
    {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-opus-4-5",
        max_tokens: 2048,
        stream: true,
        system,
        messages: [{ role: "user", content: user }],
      }),
    }
  );

  if (!anthropicResponse.ok) {
    const errText = await anthropicResponse.text();
    return NextResponse.json(
      { error: `Anthropic API error ${anthropicResponse.status}: ${errText}` },
      { status: 502 }
    );
  }

  // Proxy the SSE stream directly
  return new Response(anthropicResponse.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "X-Accel-Buffering": "no",
    },
  });
}
