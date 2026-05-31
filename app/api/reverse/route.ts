import { NextResponse } from "next/server";
import { USER_PROFILE } from "@/lib/user-profile";

/**
 * POST /api/reverse
 *
 * Accepts a job posting URL (and/or pasted text). Fetches the job details,
 * streams a Claude company/role intelligence analysis, then appends a
 * [SCOUT_RESULTS] SSE event with similar open roles found via SerpAPI.
 *
 * SSE event format:
 *   - Standard Anthropic content_block_delta events for the analysis text
 *   - Final: data: [SCOUT_RESULTS] {"jobs": [...]}
 */
export const runtime = "nodejs";
export const maxDuration = 90;

// ── Job detail fetchers ────────────────────────────────────────────────────────

interface JobDetails {
  title: string;
  company: string;
  orgSlug: string;
  location: string | null;
  salary: string | null;
  description: string;
  sourceUrl: string;
}

/** Parse an Ashby job-board URL and return { orgSlug, jobId } */
function parseAshbyUrl(url: string): { orgSlug: string; jobId: string } | null {
  const m = url.match(/jobs\.ashbyhq\.com\/([^/]+)\/([a-f0-9-]{36})/i);
  return m ? { orgSlug: m[1], jobId: m[2] } : null;
}

/** Parse a Greenhouse URL and return { orgSlug, jobId } */
function parseGreenhouseUrl(url: string): { orgSlug: string; jobId: string } | null {
  const m = url.match(/greenhouse\.io\/([^/]+)\/jobs\/(\d+)/i);
  return m ? { orgSlug: m[1], jobId: m[2] } : null;
}

async function fetchAshbyJob(orgSlug: string, jobId: string): Promise<Partial<JobDetails>> {
  try {
    const res = await fetch(
      `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(orgSlug)}?includeCompensation=true`,
      { headers: { Accept: "application/json" }, next: { revalidate: 0 } }
    );
    if (!res.ok) return { orgSlug };
    const data = (await res.json()) as {
      jobs?: Array<{
        id: string;
        title?: string;
        location?: string;
        publishedAt?: string;
        descriptionHtml?: string;
        descriptionPlain?: string;
        compensation?: { summaryComponents?: Array<{ label?: string; value?: string }> };
      }>;
    };
    const job = data.jobs?.find((j) => j.id === jobId);
    if (!job) return { orgSlug, company: orgSlug };
    const description =
      job.descriptionPlain ??
      (job.descriptionHtml
        ? job.descriptionHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
        : "");
    const salary =
      job.compensation?.summaryComponents?.map((c) => `${c.label}: ${c.value}`).join(", ") ??
      null;
    return {
      title: job.title,
      company: orgSlug,
      orgSlug,
      location: job.location ?? null,
      salary,
      description,
    };
  } catch {
    return { orgSlug, company: orgSlug };
  }
}

async function fetchGreenhouseJob(orgSlug: string, jobId: string): Promise<Partial<JobDetails>> {
  try {
    const res = await fetch(
      `https://job-boards.greenhouse.io/${encodeURIComponent(orgSlug)}/jobs/${jobId}`,
      { next: { revalidate: 0 } }
    );
    if (!res.ok) return { orgSlug };
    const html = await res.text();
    // Strip tags, collapse whitespace
    const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    // Rough title extraction
    const titleMatch = html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
    return {
      orgSlug,
      company: orgSlug,
      description: text.slice(0, 4000),
      title: titleMatch?.[1]?.trim(),
    };
  } catch {
    return { orgSlug, company: orgSlug };
  }
}

/** Best-effort generic HTML fetch */
async function fetchGenericPage(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; job-search-app/1.0)" },
      next: { revalidate: 0 },
    });
    if (!res.ok) return "";
    const html = await res.text();
    return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 4000);
  } catch {
    return "";
  }
}

// ── SerpAPI scout ─────────────────────────────────────────────────────────────

interface ScoutJob {
  title: string;
  company: string;
  location: string | null;
  via: string | null;
  applyUrl: string | null;
  postedAt: string | null;
}

async function runScoutSearches(queries: string[]): Promise<ScoutJob[]> {
  const apiKey = process.env.SERPAPI_KEY;
  if (!apiKey || queries.length === 0) return [];

  const seen = new Set<string>();
  const results: ScoutJob[] = [];

  await Promise.allSettled(
    queries.slice(0, 4).map(async (q) => {
      try {
        const params = new URLSearchParams({
          engine: "google_jobs",
          q,
          api_key: apiKey,
          hl: "en",
          gl: "ca",
        });
        const res = await fetch(`https://serpapi.com/search.json?${params}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          jobs_results?: Array<{
            title?: string;
            company_name?: string;
            location?: string;
            via?: string;
            job_id?: string;
            share_link?: string;
            apply_options?: Array<{ link?: string }>;
            detected_extensions?: { posted_at?: string };
          }>;
        };
        for (const j of data.jobs_results ?? []) {
          if (!j.title || !j.company_name) continue;
          const key = `${j.company_name}|${j.title}`;
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({
            title: j.title,
            company: j.company_name,
            location: j.location ?? null,
            via: j.via ?? null,
            applyUrl: j.apply_options?.[0]?.link ?? j.share_link ?? null,
            postedAt: j.detected_extensions?.posted_at ?? null,
          });
        }
      } catch {
        // swallow individual query errors
      }
    })
  );

  return results.slice(0, 20);
}

// ── Main handler ──────────────────────────────────────────────────────────────

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY not configured" }, { status: 500 });
  }

  let body: { url?: string; pastedText?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { url = "", pastedText = "" } = body;
  if (!url.trim() && !pastedText.trim()) {
    return NextResponse.json({ error: "Provide a job URL or paste the job description" }, { status: 400 });
  }

  // ── Fetch job details ──────────────────────────────────────────────────────
  let details: Partial<JobDetails> = { sourceUrl: url };

  if (pastedText.trim()) {
    // User pasted the JD — use it directly
    details.description = pastedText.trim().slice(0, 5000);
    details.sourceUrl = url;
  } else {
    const ashby = parseAshbyUrl(url);
    const greenhouse = parseGreenhouseUrl(url);

    if (ashby) {
      details = { ...details, ...(await fetchAshbyJob(ashby.orgSlug, ashby.jobId)) };
    } else if (greenhouse) {
      details = { ...details, ...(await fetchGreenhouseJob(greenhouse.orgSlug, greenhouse.jobId)) };
    } else {
      const html = await fetchGenericPage(url);
      details.description = html;
    }
  }

  const jobContext = [
    details.title ? `Title: ${details.title}` : null,
    details.company ? `Company: ${details.company}` : null,
    details.location ? `Location: ${details.location}` : null,
    details.salary ? `Compensation: ${details.salary}` : null,
    url ? `Source URL: ${url}` : null,
    "",
    details.description
      ? details.description.slice(0, 4500)
      : "(No description available — working from URL signals only)",
  ]
    .filter((l) => l !== null)
    .join("\n");

  // ── Kick off SerpAPI scout searches in parallel ────────────────────────────
  // Build queries from what we know before Claude runs (best-effort, fast).
  const co = details.company ?? "";
  const role = details.title ?? "";

  // Derive quick scout queries from company + role signals
  const quickQueries = [
    role ? `Director ${role.replace(/Director,?\s*/i, "").trim()} remote Canada` : null,
    co ? `site:jobs.ashbyhq.com OR site:job-boards.greenhouse.io Director Marketing ${co}` : null,
    role ? `"Director" OR "VP" ${role.replace(/Director,?\s*/i, "").trim()} DTC ecommerce Toronto` : null,
    `Director Performance Marketing DTC health wellness remote`,
  ].filter(Boolean) as string[];

  const scoutPromise = runScoutSearches(quickQueries);

  // ── Build Claude prompt ────────────────────────────────────────────────────
  const system = `You are a competitive intelligence and job-scouting advisor for ${USER_PROFILE.name} — ${USER_PROFILE.currentRole} at ${USER_PROFILE.currentCompany}, ${USER_PROFILE.companyDescription}. ${USER_PROFILE.name} is actively evaluating new senior roles.

Your job: analyze a job posting from any company (even outside their usual scope), extract intelligence about THAT COMPANY and what they're hiring for, and identify the right peer companies and roles to target next.

Think like a headhunter who reads between the lines of a JD. What does this posting reveal about the company's growth stage, priorities, and culture? Who are the similar companies? What specific roles should ${USER_PROFILE.name} be looking at right now?

Be specific. Name actual companies. Give real search terms. No generic advice.`;

  const userPrompt = `Analyze this job posting and produce a reverse intelligence report for ${USER_PROFILE.name}.

${jobContext}

---

Structure your response as follows:

## Company Profile

Who is this company? Extract: business model, estimated revenue / stage, customer base, geographic focus, growth trajectory, and any culture signals from the JD language. If comp is disclosed, note what that tells us about the company's pay philosophy.

## What This Posting Signals

What is this company actually investing in right now? Read past the job title — what do the requirements, scope, and language tell us about their strategic priorities? What problem are they really trying to solve with this hire?

## Similar Companies to Target

Name 8–10 specific companies ${USER_PROFILE.name} should look at that are similar to this one in: business model, stage, industry, or culture. For each company, one line on why it's comparable and what to look for there.

## Search Queries to Run

List 4–6 specific Google Jobs / LinkedIn search strings to run right now to find open roles at these peer companies. Format each as a clean search string ready to paste into a job board.

SEARCH: <query 1>
SEARCH: <query 2>
(etc.)`;

  // ── Stream Claude + append scout results ──────────────────────────────────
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
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  if (!anthropicResponse.ok) {
    const errText = await anthropicResponse.text();
    return NextResponse.json(
      { error: `Anthropic API error ${anthropicResponse.status}: ${errText}` },
      { status: 502 }
    );
  }

  // Build a transform stream: pipe Anthropic events, then append SCOUT_RESULTS
  const encoder = new TextEncoder();

  const readable = new ReadableStream({
    async start(controller) {
      const reader = anthropicResponse.body!.getReader();
      const decoder = new TextDecoder();

      // Stream Anthropic events as-is
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        controller.enqueue(value);
        // Decode to check for message_stop — we enqueue first so the client
        // gets the delta immediately, then check for end-of-stream.
        const text = decoder.decode(value, { stream: true });
        if (text.includes('"message_stop"')) break;
      }

      // Wait for SerpAPI results and append as a final event
      try {
        const scoutJobs = await scoutPromise;
        const scoutEvent = `data: [SCOUT_RESULTS] ${JSON.stringify({ jobs: scoutJobs })}\n\n`;
        controller.enqueue(encoder.encode(scoutEvent));
      } catch {
        // Don't fail the whole response if scout fails
      }

      controller.close();
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "X-Accel-Buffering": "no",
    },
  });
}
