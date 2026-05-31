"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/components/ui/cn";

// ── Types ─────────────────────────────────────────────────────────────────────

interface KpiData {
  name: string;
  description: string;
  threshold: number;
  kpiValue: number | null;
  fired: boolean;
  jobs?: Array<{ id: string; title: string; company: string; blended_score?: number; ageDays?: number; pipeline_status?: string }>;
  weekJobCount?: number;
}

interface KpiSnapshot {
  high_score_alert: KpiData;
  stale_shortlist: KpiData;
  market_thinning: KpiData;
}

interface TriggerResult {
  key: string;
  name: string;
  fired: boolean;
  kpiValue: number | null;
  threshold: number;
  emailSent: boolean;
  emailId?: string;
  skippedReason?: string;
  error?: string;
}

interface RunResult {
  summary: { evaluated: number; fired: number; emailsSent: number; dryRun: boolean };
  results: TriggerResult[];
}

type TriggerKey = "high_score_alert" | "stale_shortlist" | "market_thinning";

// ── Trigger card config ───────────────────────────────────────────────────────

const TRIGGER_CONFIG: Array<{
  key: TriggerKey;
  icon: string;
  thresholdLabel: string;
  kpiFormatter: (kpi: KpiData) => string;
  thresholdFormatter: (kpi: KpiData) => string;
}> = [
  {
    key: "high_score_alert",
    icon: "🎯",
    thresholdLabel: "Min score",
    kpiFormatter: (kpi) =>
      kpi.kpiValue === null ? "—" : `${kpi.kpiValue} new role${kpi.kpiValue !== 1 ? "s" : ""}`,
    thresholdFormatter: (kpi) => `≥ ${kpi.threshold}/10 in last 48h`,
  },
  {
    key: "stale_shortlist",
    icon: "⏰",
    thresholdLabel: "Days untouched",
    kpiFormatter: (kpi) =>
      kpi.kpiValue === null ? "—" : `${kpi.kpiValue} stale role${kpi.kpiValue !== 1 ? "s" : ""}`,
    thresholdFormatter: (kpi) => `> ${kpi.threshold} days, no action`,
  },
  {
    key: "market_thinning",
    icon: "📉",
    thresholdLabel: "Min avg score",
    kpiFormatter: (kpi) =>
      kpi.kpiValue === null
        ? kpi.weekJobCount !== undefined && kpi.weekJobCount < 5
          ? `< 5 jobs scored (${kpi.weekJobCount ?? 0})`
          : "—"
        : `${kpi.kpiValue}/10 avg`,
    thresholdFormatter: (kpi) => `≤ ${kpi.threshold}/10 weekly avg`,
  },
];

// ── Status badge ──────────────────────────────────────────────────────────────

function StatusBadge({ fired, kpiValue }: { fired: boolean; kpiValue: number | null }) {
  if (kpiValue === null) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-panel-3 text-muted border border-line">
        <span className="w-1.5 h-1.5 rounded-full bg-muted/40" />
        No data
      </span>
    );
  }
  if (fired) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-bad/10 text-bad border border-bad/30">
        <span className="w-1.5 h-1.5 rounded-full bg-bad animate-pulse" />
        Triggered
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-good/10 text-good border border-good/30">
      <span className="w-1.5 h-1.5 rounded-full bg-good" />
      Clear
    </span>
  );
}

// ── Job mini-list ─────────────────────────────────────────────────────────────

function JobMiniList({
  jobs,
  scoreKey = "blended_score",
}: {
  jobs: KpiData["jobs"];
  scoreKey?: string;
}) {
  if (!jobs?.length) return null;
  return (
    <ul className="mt-3 space-y-1.5">
      {jobs.slice(0, 4).map((j) => (
        <li key={j.id} className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-fg/80 truncate">
            {j.title} <span className="text-muted/60">at {j.company}</span>
          </span>
          <span className="shrink-0 text-muted font-mono">
            {j.blended_score != null ? `${j.blended_score}/10` : j.ageDays != null ? `${j.ageDays}d` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

// ── Run result row ────────────────────────────────────────────────────────────

function RunResultRow({ result }: { result: TriggerResult }) {
  const config = TRIGGER_CONFIG.find((c) => c.key === result.key);
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-line last:border-0">
      <span className="text-lg shrink-0">{config?.icon ?? "⚡"}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[13px] font-medium text-fg">{result.name}</span>
          {result.emailSent && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-good/10 text-good border border-good/30 font-medium">
              Email sent
            </span>
          )}
          {!result.fired && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-panel-3 text-muted border border-line font-medium">
              Did not fire
            </span>
          )}
          {result.error && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-bad/10 text-bad border border-bad/30 font-medium">
              Error
            </span>
          )}
        </div>
        {result.skippedReason && (
          <p className="text-[11px] text-muted mt-0.5">{result.skippedReason}</p>
        )}
        {result.error && (
          <p className="text-[11px] text-bad mt-0.5 font-mono truncate">{result.error}</p>
        )}
        {result.emailId && (
          <p className="text-[10px] text-muted/60 mt-0.5 font-mono">ID: {result.emailId}</p>
        )}
      </div>
    </div>
  );
}

// ── Main panel ────────────────────────────────────────────────────────────────

export function TriggersPanel() {
  const [kpis, setKpis] = useState<KpiSnapshot | null>(null);
  const [kpiLoading, setKpiLoading] = useState(true);
  const [runState, setRunState] = useState<"idle" | "running" | "done" | "error">("idle");
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [runError, setRunError] = useState("");
  const [dryRun, setDryRun] = useState(false);
  const [selectedTriggers, setSelectedTriggers] = useState<Set<TriggerKey>>(
    new Set(["high_score_alert", "stale_shortlist", "market_thinning"])
  );

  // Load KPI snapshot on mount
  const loadKpis = useCallback(async () => {
    setKpiLoading(true);
    try {
      const res = await fetch("/api/triggers/evaluate");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setKpis(data.kpis);
    } catch (e) {
      console.error("Failed to load KPIs", e);
    } finally {
      setKpiLoading(false);
    }
  }, []);

  useEffect(() => { loadKpis(); }, [loadKpis]);

  const toggleTrigger = (key: TriggerKey) => {
    setSelectedTriggers((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const runEvaluation = async () => {
    if (runState === "running" || selectedTriggers.size === 0) return;
    setRunState("running");
    setRunResult(null);
    setRunError("");

    try {
      const secret = process.env.NEXT_PUBLIC_REFRESH_SECRET ?? "";
      const res = await fetch("/api/triggers/evaluate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
        },
        body: JSON.stringify({
          triggers: Array.from(selectedTriggers),
          dryRun,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }

      const data: RunResult = await res.json();
      setRunResult(data);
      setRunState("done");
      // Refresh KPIs
      loadKpis();
    } catch (e) {
      setRunError(e instanceof Error ? e.message : String(e));
      setRunState("error");
    }
  };

  const firedCount = kpis
    ? Object.values(kpis).filter((k) => k.fired).length
    : 0;

  return (
    <div>
      {/* Header */}
      <div className="mb-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">Trigger Rules</h1>
            <p className="text-[13px] text-muted mt-1">
              KPI thresholds that fire advisor emails when your search goes off-track.
            </p>
          </div>
          {kpis && firedCount > 0 && (
            <div className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-bad/10 border border-bad/30 text-bad text-[12px] font-semibold">
              <span className="w-2 h-2 rounded-full bg-bad animate-pulse" />
              {firedCount} trigger{firedCount > 1 ? "s" : ""} active
            </div>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {TRIGGER_CONFIG.map(({ key, icon, kpiFormatter, thresholdFormatter }) => {
          const kpi = kpis?.[key];
          const isSelected = selectedTriggers.has(key);

          return (
            <div
              key={key}
              onClick={() => toggleTrigger(key)}
              className={cn(
                "bg-panel border rounded-xl p-4 cursor-pointer transition-all select-none",
                isSelected
                  ? "border-accent/50 ring-1 ring-accent/20"
                  : "border-line opacity-60 hover:opacity-80"
              )}
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <span className="text-xl">{icon}</span>
                {kpi ? (
                  <StatusBadge fired={kpi.fired} kpiValue={kpi.kpiValue} />
                ) : (
                  <div className="h-5 w-14 bg-panel-3 rounded-full animate-pulse" />
                )}
              </div>

              <p className="text-[13px] font-semibold text-fg leading-snug mb-0.5">
                {kpi?.name ?? "Loading…"}
              </p>
              <p className="text-[11px] text-muted mb-3">{kpi?.description ?? ""}</p>

              <div className="space-y-1 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-muted/70">Current</span>
                  <span
                    className={cn(
                      "font-semibold font-mono",
                      kpiLoading ? "text-muted/40" : kpi?.fired ? "text-bad" : "text-fg"
                    )}
                  >
                    {kpiLoading ? "…" : kpi ? kpiFormatter(kpi) : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted/70">Fires when</span>
                  <span className="text-muted font-mono">
                    {kpi ? thresholdFormatter(kpi) : "—"}
                  </span>
                </div>
              </div>

              {kpi?.fired && kpi.jobs && kpi.jobs.length > 0 && (
                <JobMiniList jobs={kpi.jobs} />
              )}

              {!isSelected && (
                <p className="mt-3 text-[10px] text-muted/50 italic">Click to include in run</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Controls */}
      <div className="bg-panel border border-line rounded-xl p-5 mb-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <p className="text-[13px] font-semibold text-fg">Run Evaluation</p>
            <p className="text-[11px] text-muted mt-0.5">
              {selectedTriggers.size === 0
                ? "Select at least one trigger above"
                : `Evaluating ${selectedTriggers.size} trigger${selectedTriggers.size > 1 ? "s" : ""}`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <div
                onClick={() => setDryRun((v) => !v)}
                className={cn(
                  "relative w-8 h-4 rounded-full transition-colors",
                  dryRun ? "bg-accent" : "bg-panel-3 border border-line"
                )}
              >
                <div
                  className={cn(
                    "absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform",
                    dryRun ? "translate-x-4" : "translate-x-0.5"
                  )}
                />
              </div>
              <span className="text-[12px] text-muted">Dry run</span>
            </label>
            <button
              onClick={runEvaluation}
              disabled={runState === "running" || selectedTriggers.size === 0}
              className={cn(
                "px-5 py-2 rounded-lg text-[13px] font-semibold transition-all",
                runState === "running" || selectedTriggers.size === 0
                  ? "bg-panel-3 text-muted cursor-not-allowed"
                  : "bg-accent text-bg hover:bg-accent/90 active:scale-[0.98]"
              )}
            >
              {runState === "running" ? "Running…" : dryRun ? "Run Dry Check" : "Run & Send Emails"}
            </button>
          </div>
        </div>

        {dryRun && (
          <div className="mt-3 px-3 py-2 rounded-lg bg-accent/5 border border-accent/20 text-[11px] text-accent/80">
            Dry run mode — triggers are evaluated and results shown, but <strong>no emails are sent</strong>.
          </div>
        )}
      </div>

      {/* Run results */}
      {runState === "done" && runResult && (
        <div className="bg-panel border border-line rounded-xl p-5">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-line">
            <div>
              <p className="text-[12px] uppercase tracking-wider font-semibold text-muted">
                Evaluation Result
              </p>
              <p className="text-[13px] text-fg mt-0.5">
                {runResult.summary.fired} of {runResult.summary.evaluated} triggered
                {runResult.summary.emailsSent > 0 && ` · ${runResult.summary.emailsSent} email${runResult.summary.emailsSent > 1 ? "s" : ""} sent`}
                {runResult.summary.dryRun && " · dry run"}
              </p>
            </div>
            <button
              onClick={() => setRunState("idle")}
              className="text-[12px] text-muted hover:text-fg transition-colors"
            >
              ✕ Clear
            </button>
          </div>
          <div>
            {runResult.results.map((r) => (
              <RunResultRow key={r.key} result={r} />
            ))}
          </div>
        </div>
      )}

      {runState === "error" && (
        <div className="bg-panel border border-bad/30 rounded-xl p-5">
          <p className="text-[13px] font-semibold text-bad mb-1">Evaluation failed</p>
          <p className="text-[13px] text-muted">{runError}</p>
          <button onClick={() => setRunState("idle")} className="mt-3 text-[12px] text-muted hover:text-fg">
            ← Back
          </button>
        </div>
      )}

      {/* Explainer */}
      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            icon: "🎯",
            title: "New Apply Now Alert",
            body: "Fires when a role with blended score ≥ 8.0 appears within 48 hours of ingestion. Email includes a brief on why the role stands out and a suggested first move.",
          },
          {
            icon: "⏰",
            title: "Stale Shortlist Alert",
            body: "Fires when apply_now or apply_week roles sit untouched for 14+ days. Email delivers a narrative hook from the Narrative Coach advisor for the strongest stale role.",
          },
          {
            icon: "📉",
            title: "Market Thinning Alert",
            body: "Fires when the average blended score of this week's scored roles drops below 5.5. Email includes a Comp Intelligence read on where quality is thin and how to adapt.",
          },
        ].map(({ icon, title, body }) => (
          <div key={title} className="bg-panel-2 border border-line rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-base">{icon}</span>
              <p className="text-[12px] font-semibold text-fg">{title}</p>
            </div>
            <p className="text-[11px] text-muted/80 leading-relaxed">{body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
