import "server-only";
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { sendAlert, buildEmailHtml } from "@/lib/email/resend";
import { USER_PROFILE } from "@/lib/user-profile";

export const runtime = "nodejs";
export const maxDuration = 120;

// ── Anthropic helper (raw fetch, no SDK dep) ──────────────────────────────────

async function claudeComplete(system: string, userMessage: string, maxTokens = 700): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY ?? "",
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-opus-4-5",
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: userMessage }],
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Anthropic error ${res.status}: ${txt.slice(0, 200)}`);
  }
  const data = await res.json();
  return (data.content?.[0]?.text ?? "") as string;
}

// ── Trigger definitions ───────────────────────────────────────────────────────

export type TriggerKey = "weekly_digest" | "stale_shortlist" | "market_thinning";

export interface TriggerResult {
  key: TriggerKey;
  name: string;
  fired: boolean;
  kpiValue: number | null;
  threshold: number | null;
  emailSent: boolean;
  emailId?: string;
  skippedReason?: string;
  error?: string;
}

// ── Rule 1: Weekly Digest ─────────────────────────────────────────────────────
// Always fires on the weekly cron. Mirrors the home page exactly:
//   - All apply_now roles (sorted by score)
//   - Top apply_week roles
//   - All verify_first roles (needs research before applying)
//   - Pipeline status summary (applied / screening / interviewing)

async function evaluateWeeklyDigest(dryRun: boolean): Promise<TriggerResult> {
  const key: TriggerKey = "weekly_digest";
  const name = "Weekly Digest";

  const supabase = getSupabaseServer();

  const [
    { data: applyNowJobs },
    { data: applyWeekJobs },
    { data: verifyFirstJobs },
    { data: pipelineJobs },
  ] = await Promise.all([
    supabase
      .from("jobs_dashboard")
      .select("id,title,company,location,blended_score,role_fit_score,company_score,rationale")
      .eq("decision", "apply_now")
      .order("blended_score", { ascending: false }),
    supabase
      .from("jobs_dashboard")
      .select("id,title,company,location,blended_score,rationale")
      .eq("decision", "apply_week")
      .order("blended_score", { ascending: false })
      .limit(8),
    supabase
      .from("jobs_dashboard")
      .select("id,title,company,location,blended_score,rationale")
      .eq("decision", "verify_first")
      .not("blended_score", "is", null)
      .order("blended_score", { ascending: false }),
    supabase
      .from("jobs_dashboard")
      .select("pipeline_status")
      .in("pipeline_status", ["applied", "screening", "interviewing", "offer"]),
  ]);

  const applyNow = applyNowJobs ?? [];
  const applyWeek = applyWeekJobs ?? [];
  const verifyFirst = verifyFirstJobs ?? [];
  const pipeline = pipelineJobs ?? [];

  // Always fires — this is a Saturday summary, not a conditional alert.
  const fired = true;
  const kpiValue = applyNow.length + applyWeek.length + verifyFirst.length;

  if (dryRun) {
    return { key, name, fired, kpiValue, threshold: null, emailSent: false, skippedReason: "Dry run — email suppressed" };
  }

  // Pipeline counts
  const pipelineCounts = {
    applied: pipeline.filter((j) => j.pipeline_status === "applied").length,
    screening: pipeline.filter((j) => j.pipeline_status === "screening").length,
    interviewing: pipeline.filter((j) => j.pipeline_status === "interviewing").length,
    offer: pipeline.filter((j) => j.pipeline_status === "offer").length,
  };
  const activeInPipeline = Object.values(pipelineCounts).reduce((a, b) => a + b, 0);

  // Format job lists for Claude prompt
  const applyNowSummary = applyNow
    .map((j) => `- **${j.title}** at ${j.company} — ${j.blended_score}/10 (Role: ${j.role_fit_score}, Co: ${j.company_score})`)
    .join("\n");

  const applyWeekSummary = applyWeek
    .map((j) => `- **${j.title}** at ${j.company} — ${j.blended_score}/10`)
    .join("\n");

  const verifyFirstSummary = verifyFirst
    .map((j) => {
      const credNote = j.rationale?.credibility?.note ?? "";
      return `- **${j.title}** at ${j.company} — ${j.blended_score}/10${credNote ? ` (${credNote})` : ""}`;
    })
    .join("\n");

  const analysis = await claudeComplete(
    "You are a job search advisor for ${USER_PROFILE.name}, ${USER_PROFILE.currentRole} in ${USER_PROFILE.location}." +
      "Be concise, direct, and action-oriented. No preamble. Use ## for sections. Max 280 words.",
    `Here is ${USER_PROFILE.name}'s current job pipeline as of this week:\n\n` +
      `APPLY NOW (${applyNow.length} roles):\n${applyNowSummary || "None"}\n\n` +
      `APPLY THIS WEEK (${applyWeek.length} roles, top 8 shown):\n${applyWeekSummary || "None"}\n\n` +
      `VERIFY FIRST (${verifyFirst.length} roles — good score but a flag to check before applying):\n${verifyFirstSummary || "None"}\n\n` +
      `ACTIVE PIPELINE: ${activeInPipeline} in progress (${pipelineCounts.applied} applied, ${pipelineCounts.screening} screening, ${pipelineCounts.interviewing} interviewing, ${pipelineCounts.offer} offer)\n\n` +
      `Write a brief weekly priorities brief covering:\n## This Week's Priority\n## Verify-First Actions\n## Pipeline Check\n\nBe specific to these exact roles and companies.`,
    900
  );

  // Build markdown for email body
  const applyNowMd = applyNow.length
    ? applyNow.map((j) => `- **${j.title}** at ${j.company} — ${j.blended_score}/10`).join("\n")
    : "_None this week_";

  const applyWeekMd = applyWeek.length
    ? applyWeek.map((j) => `- **${j.title}** at ${j.company} — ${j.blended_score}/10`).join("\n")
    : "_None this week_";

  const verifyFirstMd = verifyFirst.length
    ? verifyFirst.map((j) => {
        const note = j.rationale?.credibility?.note;
        return `- **${j.title}** at ${j.company} — ${j.blended_score}/10${note ? `\n  ↳ _${note}_` : ""}`;
      }).join("\n")
    : "_None_";

  const html = buildEmailHtml({
    title: `${applyNow.length} Apply Now · ${applyWeek.length} Apply This Week · ${verifyFirst.length} Verify First`,
    subtitle: "Weekly Digest · Job Search Dashboard",
    kpiSummary:
      `${applyNow.length} Apply Now  ·  ${applyWeek.length} Apply This Week  ·  ${verifyFirst.length} Verify First  ·  ${activeInPipeline} in pipeline`,
    analysisMarkdown:
      `## Apply Now\n${applyNowMd}\n\n` +
      `## Apply This Week (top ${applyWeek.length})\n${applyWeekMd}\n\n` +
      `## Verify First\n${verifyFirstMd}\n\n` +
      `---\n\n${analysis}`,
    ctaUrl: "https://indeed-search-app.vercel.app/?tab=apply",
    ctaLabel: "Open Dashboard →",
  });

  try {
    const subjectTop = applyNow[0] ? `${applyNow[0].title} at ${applyNow[0].company}` : `${applyWeek[0]?.title ?? "no top role"} at ${applyWeek[0]?.company ?? ""}`;
    const { id } = await sendAlert({
      subject: `📋 Weekly digest — ${applyNow.length} Apply Now, ${applyWeek.length} Apply Week · ${subjectTop}`,
      html,
    });
    return { key, name, fired, kpiValue, threshold: null, emailSent: true, emailId: id };
  } catch (e) {
    return { key, name, fired, kpiValue, threshold: null, emailSent: false, error: e instanceof Error ? e.message : String(e) };
  }
}

// ── Rule 2: Stale Shortlist ───────────────────────────────────────────────────
// Fire when apply_now / apply_week / verify_first roles are >14 days old
// with no pipeline action. Motivates Michael to act or archive.

async function evaluateStaleShortlist(dryRun: boolean): Promise<TriggerResult> {
  const key: TriggerKey = "stale_shortlist";
  const name = "Stale Shortlist Alert";
  const threshold = 14; // days

  const supabase = getSupabaseServer();
  const cutoff = new Date(Date.now() - threshold * 24 * 60 * 60 * 1000).toISOString();

  const { data: jobs, error } = await supabase
    .from("jobs_dashboard")
    .select("id,title,company,blended_score,first_seen_at,pipeline_status,decision,rationale")
    .in("decision", ["apply_now", "apply_week", "verify_first"])
    .lte("first_seen_at", cutoff)
    .or("pipeline_status.eq.not_applied,pipeline_status.is.null")
    .order("blended_score", { ascending: false });

  if (error) {
    return { key, name, fired: false, kpiValue: null, threshold, emailSent: false, error: error.message };
  }

  const staleJobs = (jobs ?? []).slice(0, 8);
  const fired = staleJobs.length > 0;
  const kpiValue = staleJobs.length;

  if (!fired) {
    return { key, name, fired, kpiValue, threshold, emailSent: false, skippedReason: "No stale roles" };
  }
  if (dryRun) {
    return { key, name, fired, kpiValue, threshold, emailSent: false, skippedReason: "Dry run — email suppressed" };
  }

  const jobsSummary = staleJobs
    .map((j) => {
      const ageDays = Math.floor((Date.now() - new Date(j.first_seen_at).getTime()) / 86400000);
      const credNote = j.rationale?.credibility?.note ?? "";
      return `- ${j.title} at ${j.company} (${j.decision}, score: ${j.blended_score}/10, ${ageDays}d old${credNote ? `, note: ${credNote}` : ""})`;
    })
    .join("\n");

  const analysis = await claudeComplete(
    `You are a job search coach for ${USER_PROFILE.name}. They have shortlisted and verify-first roles they have not acted on. Be direct and motivating. No preamble.`,
    `${USER_PROFILE.name} has ${staleJobs.length} roles sitting untouched for 14+ days:\n\n${jobsSummary}\n\n` +
      `Write a brief nudge covering:\n## Why These Are Stalling\n## Top Pick — Narrative Hook\n## This Week's Action\n\nMax 220 words. Be specific to these exact companies and roles.`
  );

  const html = buildEmailHtml({
    title: `${staleJobs.length} shortlisted role${staleJobs.length > 1 ? "s" : ""} going cold`,
    subtitle: "Narrative Coach · Stale Shortlist Alert",
    kpiSummary: `${staleJobs.length} apply_now / apply_week / verify_first role${staleJobs.length > 1 ? "s" : ""} with no pipeline action after ${threshold}+ days`,
    analysisMarkdown:
      `## Stale Roles\n${staleJobs.map((j) => {
        const ageDays = Math.floor((Date.now() - new Date(j.first_seen_at).getTime()) / 86400000);
        return `- **${j.title}** at ${j.company} — ${ageDays}d old · ${j.blended_score}/10 · _${j.decision}_`;
      }).join("\n")}\n\n${analysis}`,
    ctaUrl: "https://indeed-search-app.vercel.app/?tab=apply",
    ctaLabel: "Review Shortlist →",
  });

  try {
    const { id } = await sendAlert({
      subject: `⏰ ${staleJobs.length} shortlisted role${staleJobs.length > 1 ? "s" : ""} going cold — time to act`,
      html,
    });
    return { key, name, fired, kpiValue, threshold, emailSent: true, emailId: id };
  } catch (e) {
    return { key, name, fired, kpiValue, threshold, emailSent: false, error: e instanceof Error ? e.message : String(e) };
  }
}

// ── Rule 3: Market Thinning ───────────────────────────────────────────────────
// Fire when avg blended_score of jobs scored this week is ≤ 5.5.

async function evaluateMarketThinning(dryRun: boolean): Promise<TriggerResult> {
  const key: TriggerKey = "market_thinning";
  const name = "Market Thinning Alert";
  const threshold = 5.5;

  const supabase = getSupabaseServer();
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data: jobs, error } = await supabase
    .from("jobs_dashboard")
    .select("blended_score, decision, title, company, first_seen_at")
    .gte("first_seen_at", since)
    .not("blended_score", "is", null)
    .neq("decision", "skip");

  if (error) {
    return { key, name, fired: false, kpiValue: null, threshold, emailSent: false, error: error.message };
  }

  if (!jobs || jobs.length < 5) {
    return {
      key, name, fired: false, kpiValue: null, threshold, emailSent: false,
      skippedReason: `Not enough scored jobs this week (${jobs?.length ?? 0} < 5)`,
    };
  }

  const scores = jobs.map((j) => j.blended_score as number);
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const kpiValue = Math.round(avg * 10) / 10;
  const fired = kpiValue <= threshold;

  if (!fired) {
    return { key, name, fired, kpiValue, threshold, emailSent: false, skippedReason: `Avg score ${kpiValue} above threshold` };
  }
  if (dryRun) {
    return { key, name, fired, kpiValue, threshold, emailSent: false, skippedReason: "Dry run — email suppressed" };
  }

  const byTier = {
    apply_now: jobs.filter((j) => j.decision === "apply_now").length,
    apply_week: jobs.filter((j) => j.decision === "apply_week").length,
    verify_first: jobs.filter((j) => j.decision === "verify_first").length,
    low_effort: jobs.filter((j) => j.decision === "low_effort_rep").length,
  };

  const analysis = await claudeComplete(
    `You are a comp intelligence analyst for ${USER_PROFILE.name}, ${USER_PROFILE.currentRole} in ${USER_PROFILE.location}. ` +
      "You analyze job market signals to guide their search strategy. Be analytical, direct, no fluff.",
    `This week's job market data for ${USER_PROFILE.name}'s search:\n` +
      `- ${jobs.length} scored roles (excl. skips)\n` +
      `- Average blended score: ${kpiValue}/10 (threshold: ${threshold})\n` +
      `- Apply Now: ${byTier.apply_now}, Apply This Week: ${byTier.apply_week}, Verify First: ${byTier.verify_first}, Low Effort: ${byTier.low_effort}\n\n` +
      `This is below the ${threshold} threshold, indicating market thinning.\n\n` +
      `Write a comp intelligence brief covering:\n## Why the Market Is Thin This Week\n## Where Quality Is Still Showing Up\n## How to Close the Gap\n\n` +
      `Max 250 words. Reference Toronto/Canada Director-level ecommerce/marketing market conditions.`
  );

  const html = buildEmailHtml({
    title: "Market thinning — fewer strong roles this week",
    subtitle: "Comp Intelligence · Market Thinning Alert",
    kpiSummary: `Average blended score this week: ${kpiValue}/10 (${jobs.length} scored roles) — below the ${threshold} threshold`,
    analysisMarkdown:
      `## This Week's Score Distribution\n` +
      `- Apply Now: ${byTier.apply_now}\n` +
      `- Apply This Week: ${byTier.apply_week}\n` +
      `- Verify First: ${byTier.verify_first}\n` +
      `- Low Effort: ${byTier.low_effort}\n` +
      `- Average: **${kpiValue}/10**\n\n${analysis}`,
    ctaUrl: "https://indeed-search-app.vercel.app/?tab=apply",
    ctaLabel: "View Jobs →",
  });

  try {
    const { id } = await sendAlert({
      subject: `📉 Market thinning — avg score ${kpiValue}/10 this week`,
      html,
    });
    return { key, name, fired, kpiValue, threshold, emailSent: true, emailId: id };
  } catch (e) {
    return { key, name, fired, kpiValue, threshold, emailSent: false, error: e instanceof Error ? e.message : String(e) };
  }
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: Request) {
  const secret = process.env.REFRESH_API_SECRET;
  if (secret) {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (token !== secret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  let body: { triggers?: TriggerKey[]; dryRun?: boolean } = {};
  try {
    const text = await req.text();
    if (text.trim()) body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const dryRun = body.dryRun === true;
  const requested = body.triggers ?? ["weekly_digest", "stale_shortlist", "market_thinning"];

  const results: TriggerResult[] = [];

  for (const key of requested) {
    try {
      if (key === "weekly_digest") results.push(await evaluateWeeklyDigest(dryRun));
      else if (key === "stale_shortlist") results.push(await evaluateStaleShortlist(dryRun));
      else if (key === "market_thinning") results.push(await evaluateMarketThinning(dryRun));
    } catch (e) {
      results.push({
        key: key as TriggerKey,
        name: key,
        fired: false,
        kpiValue: null,
        threshold: null,
        emailSent: false,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }

  const summary = {
    evaluated: results.length,
    fired: results.filter((r) => r.fired).length,
    emailsSent: results.filter((r) => r.emailSent).length,
    dryRun,
  };

  return NextResponse.json({ summary, results });
}

// ── GET: current KPI snapshot (no email, no auth required) ───────────────────

export async function GET() {
  const supabase = getSupabaseServer();

  const [
    { data: applyNow },
    { data: applyWeek },
    { data: verifyFirst },
    { data: staleJobs },
    { data: weekJobs },
  ] = await Promise.all([
    supabase
      .from("jobs_dashboard")
      .select("id, title, company, blended_score")
      .eq("decision", "apply_now")
      .order("blended_score", { ascending: false }),
    supabase
      .from("jobs_dashboard")
      .select("id, title, company, blended_score")
      .eq("decision", "apply_week")
      .order("blended_score", { ascending: false })
      .limit(8),
    supabase
      .from("jobs_dashboard")
      .select("id, title, company, blended_score")
      .eq("decision", "verify_first")
      .not("blended_score", "is", null)
      .order("blended_score", { ascending: false }),
    supabase
      .from("jobs_dashboard")
      .select("id, title, company, first_seen_at, pipeline_status, decision, blended_score")
      .in("decision", ["apply_now", "apply_week", "verify_first"])
      .lte("first_seen_at", new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString())
      .or("pipeline_status.eq.not_applied,pipeline_status.is.null")
      .order("blended_score", { ascending: false }),
    supabase
      .from("jobs_dashboard")
      .select("blended_score, decision")
      .gte("first_seen_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
      .not("blended_score", "is", null)
      .neq("decision", "skip"),
  ]);

  const weekScores = (weekJobs ?? []).map((j) => j.blended_score as number);
  const weekAvg =
    weekScores.length >= 5
      ? Math.round((weekScores.reduce((a, b) => a + b, 0) / weekScores.length) * 10) / 10
      : null;

  return NextResponse.json({
    kpis: {
      weekly_digest: {
        name: "Weekly Digest",
        description: "Full pipeline snapshot — Apply Now, Apply This Week, Verify First",
        threshold: null,
        applyNow: applyNow ?? [],
        applyWeek: applyWeek ?? [],
        verifyFirst: verifyFirst ?? [],
        kpiValue: (applyNow?.length ?? 0) + (applyWeek?.length ?? 0) + (verifyFirst?.length ?? 0),
        fired: true, // always fires on the weekly cron
      },
      stale_shortlist: {
        name: "Stale Shortlist Alert",
        description: "Apply now/week/verify-first roles with no action after 14+ days",
        threshold: 14,
        kpiValue: (staleJobs ?? []).length,
        fired: (staleJobs ?? []).length > 0,
        jobs: (staleJobs ?? []).slice(0, 5).map((j) => ({
          ...j,
          ageDays: Math.floor((Date.now() - new Date(j.first_seen_at).getTime()) / 86400000),
        })),
      },
      market_thinning: {
        name: "Market Thinning Alert",
        description: "Avg blended score of scored jobs this week",
        threshold: 5.5,
        kpiValue: weekAvg,
        fired: weekAvg !== null && weekAvg <= 5.5,
        weekJobCount: weekScores.length,
      },
    },
  });
}
