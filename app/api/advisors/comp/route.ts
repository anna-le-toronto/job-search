import { NextResponse } from "next/server";
import { getSupabaseServerOrNull } from "@/lib/supabase/server";
import { USER_PROFILE } from "@/lib/user-profile";

/**
 * POST /api/advisors/comp
 *
 * Analyzes compensation data across selected job postings to benchmark
 * your market value — base ranges, equity structures, bonuses,
 * and total comp positioning by tier.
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
    return NextResponse.json({ error: "Provide at least one job ID" }, { status: 400 });
  }
  if (jobIds.length > 15) {
    return NextResponse.json({ error: "Maximum 15 jobs per analysis" }, { status: 400 });
  }

  const supabase = getSupabaseServerOrNull();
  if (!supabase) {
    return NextResponse.json({ error: "Database not configured" }, { status: 500 });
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

  const jobSummaries = jobs
    .map((j) => {
      const payload = j.raw_payload as Record<string, unknown> | null;
      const description =
        typeof payload?.description === "string" ? payload.description : "";
      const descTruncated =
        description.length > 2000
          ? description.slice(0, 2000) + "\n[...truncated]"
          : description;

      return [
        `### ${j.title} — ${j.company}`,
        `Location: ${j.location ?? "Not specified"}`,
        j.salary_text ? `Disclosed salary: ${j.salary_text}` : "Salary: Not disclosed",
        j.blended_score != null ? `Score: ${j.blended_score}/10 (${j.decision})` : null,
        "",
        descTruncated || "(No job description available)",
      ]
        .filter((l) => l !== null)
        .join("\n");
    })
    .join("\n\n---\n\n");

  const system = `You are a compensation intelligence analyst for ${USER_PROFILE.name} — ${USER_PROFILE.currentRole} at ${USER_PROFILE.currentCompany}, ${USER_PROFILE.companyDescription}. ${USER_PROFILE.name} is actively evaluating ${USER_PROFILE.targetRoles} in the ${USER_PROFILE.salaryRange} range.

Your job: extract and synthesize compensation intelligence from job postings, then translate that into concrete benchmarking data and negotiation leverage for ${USER_PROFILE.name}.

${USER_PROFILE.name}'s current context:
- Title: ${USER_PROFILE.currentRole}
- Company: ${USER_PROFILE.currentCompany} (${USER_PROFILE.companyDescription})
- Location: ${USER_PROFILE.location}
- Target: ${USER_PROFILE.compTarget}, equity upside where available

Be precise. Where salary is disclosed, work with the actual numbers. Where it isn't, estimate based on title, company stage, geography, and market norms — and flag the estimate clearly. Never be vague about numbers.`;

  const user = `Analyze the compensation signals across these ${jobs.length} job posting${jobs.length > 1 ? "s" : ""} and produce a comp intelligence brief.

${jobSummaries}

---

Structure your response as follows:

## Comp Snapshot by Role

For each posting, extract:
- **Base range**: disclosed or estimated (flag if estimated)
- **Variable**: bonus %, commission, or performance pay if mentioned
- **Equity**: RSUs, options, LTIP, or "not mentioned"
- **Total comp estimate**: realistic annual total
- **Notable perks**: anything that adds meaningful value (RRSP match, remote stipend, etc.)

## Market Benchmarks

Synthesize the data into clear benchmarks:
- What is the going Director-level base range in Toronto / Remote Canada for this function?
- How does this differ for US-remote roles (USD-denominated)?
- Where does the 25th / 50th / 75th percentile sit across these postings?
- What comp structures are common (base-heavy vs. variable-heavy vs. equity-heavy)?

## Your Leverage

Based on this market data:
- Are you likely above, at, or below market at your current role?
- Which roles in this set offer the strongest total comp upside?
- What comp anchors or framing should you use when negotiating? (specific numbers, not vague advice)
- Any red flags: roles that look well-paid on paper but likely aren't (no variable, no equity, HCOL location)?`;

  const anthropicResponse = await fetch("https://api.anthropic.com/v1/messages", {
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
  });

  if (!anthropicResponse.ok) {
    const errText = await anthropicResponse.text();
    return NextResponse.json(
      { error: `Anthropic API error ${anthropicResponse.status}: ${errText}` },
      { status: 502 }
    );
  }

  return new Response(anthropicResponse.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "X-Accel-Buffering": "no",
    },
  });
}
