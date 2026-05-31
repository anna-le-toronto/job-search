import { NextResponse } from "next/server";
import { getSupabaseServerOrNull } from "@/lib/supabase/server";
import { USER_PROFILE } from "@/lib/user-profile";

/**
 * POST /api/advisors/narrative
 *
 * Reads selected job postings and drafts tailored positioning language
 * for Michael's cover letter, LinkedIn message, and first-round pitch —
 * specific to each company's stated priorities and language.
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
  if (jobIds.length > 5) {
    return NextResponse.json(
      { error: "Narrative Coach works best with 1–5 roles at a time for quality output" },
      { status: 400 }
    );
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
        description.length > 3000
          ? description.slice(0, 3000) + "\n[...truncated]"
          : description;

      return [
        `### ${j.title} — ${j.company}`,
        `Location: ${j.location ?? "Not specified"}`,
        j.salary_text ? `Salary: ${j.salary_text}` : null,
        "",
        descTruncated || "(No job description available)",
      ]
        .filter((l) => l !== null)
        .join("\n");
    })
    .join("\n\n---\n\n");

  const system = `You are a positioning and narrative coach for ${USER_PROFILE.name}, who is applying for ${USER_PROFILE.targetRoles}.

${USER_PROFILE.name}'s background (use this to draft authentic, specific language):
${USER_PROFILE.backgroundBullets}

Your job: for each role, read what the company is actually looking for and draft positioning language that makes ${USER_PROFILE.name} sound like the obvious hire — using their words, their priorities, and their real experience.

Rules:
- Mirror the company's language naturally (don't copy-paste — internalize and reflect it)
- Every claim must connect to real experience from their background above
- No generic phrases like "passionate about driving results" or "proven track record of success"
- Draft language that sounds like ${USER_PROFILE.name} wrote it, not a cover letter generator
- Be concise and punchy — hiring managers read 100 of these`;

  const user = `Draft positioning language for ${USER_PROFILE.name} to use when applying to the following role${jobs.length > 1 ? "s" : ""}.

${jobSummaries}

---

For each role, produce:

## [Company] — [Title]

### Opening Hook (2–3 sentences)
The first thing ${USER_PROFILE.name} says in a cover letter or LinkedIn note. Should name-check something specific from the JD and immediately establish relevance. Don't start with "I am writing to express my interest."

### Positioning Statement (1 paragraph)
Core pitch for this specific role — what makes them the right fit, told through their actual experience. Should use the company's own framing (their words, their priorities). Target: 80–120 words.

### 3 Stories to Tell
The three experience stories to prepare for this company's interview. For each:
- **Story**: what happened, what they did, what the outcome was (2–3 sentences)
- **Why it lands here**: how it maps to what this company is clearly looking for

### Questions to Ask
3–4 sharp questions for first-round that demonstrate deep understanding of the role — and that will help evaluate if this is actually a good move.`;

  const anthropicResponse = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-opus-4-5",
      max_tokens: 3000,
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
