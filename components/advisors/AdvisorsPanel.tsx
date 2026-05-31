"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import type { JobDashboardRow } from "@/lib/supabase/types";
import { cn } from "@/components/ui/cn";

// ── Advisor type registry ────────────────────────────────────────────────────

interface AdvisorType {
  id: string;
  label: string;
  description: string;
  endpoint: string;
  available: boolean;
}

const ADVISORS: AdvisorType[] = [
  {
    id: "performance",
    label: "Performance Advisor",
    description:
      "Analyzes job postings to surface what peer companies are prioritizing — and translates those signals into development priorities for your current role.",
    endpoint: "/api/advisors/performance",
    available: true,
  },
  {
    id: "comp",
    label: "Comp Intelligence",
    description:
      "Maps salary ranges, equity structures, and total comp across postings to benchmark your market value and sharpen your negotiation position.",
    endpoint: "/api/advisors/comp",
    available: true,
  },
  {
    id: "narrative",
    label: "Narrative Coach",
    description:
      "Reads selected postings and drafts tailored positioning language, cover letter hooks, and interview stories — specific to each company's priorities. Best with 1–5 roles.",
    endpoint: "/api/advisors/narrative",
    available: true,
  },
];

// ── History ──────────────────────────────────────────────────────────────────

const HISTORY_KEY = "advisors.history.v1";
const MAX_HISTORY = 20;

interface HistoryEntry {
  id: string;
  date: string; // ISO
  advisorId: string;
  advisorLabel: string;
  roles: Array<{ title: string; company: string }>;
  output: string;
}

function loadHistory(): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveHistory(entries: HistoryEntry[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY)));
  } catch {}
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today · " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (diffDays === 1) return "Yesterday · " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" }) +
    " · " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// ── Decision badge helpers ───────────────────────────────────────────────────

const DECISION_COLORS: Record<string, string> = {
  apply_now: "text-good border-good/30 bg-good/10",
  apply_week: "text-accent border-accent/30 bg-accent/10",
  low_effort_rep: "text-mid border-mid/30 bg-mid/10",
  skip: "text-muted border-line bg-panel-2",
};

const DECISION_LABELS: Record<string, string> = {
  apply_now: "Apply Now",
  apply_week: "This Week",
  low_effort_rep: "Low Effort",
  skip: "Skip",
};

// ── Simple markdown renderer ─────────────────────────────────────────────────

function MarkdownOutput({ text }: { text: string }) {
  if (!text) return null;

  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let listBuffer: string[] = [];
  let key = 0;

  const flushList = () => {
    if (listBuffer.length > 0) {
      elements.push(
        <ul key={key++} className="list-disc list-inside space-y-1 ml-0 my-2">
          {listBuffer.map((item, i) => (
            <li key={i} className="text-[13px] text-fg/90 leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      listBuffer = [];
    }
  };

  for (const line of lines) {
    if (line.startsWith("## ")) {
      flushList();
      elements.push(
        <h2 key={key++} className="text-[13px] uppercase tracking-wider font-semibold text-muted mt-7 mb-2.5 first:mt-0">
          {line.slice(3)}
        </h2>
      );
    } else if (line.startsWith("### ")) {
      flushList();
      elements.push(
        <h3 key={key++} className="text-[14px] font-semibold text-fg mt-5 mb-1.5">
          {line.slice(4)}
        </h3>
      );
    } else if (line.startsWith("- ") || line.startsWith("• ")) {
      listBuffer.push(line.slice(2));
    } else if (line.trim() === "") {
      flushList();
      if (elements.length > 0) elements.push(<div key={key++} className="h-1" />);
    } else if (line.startsWith("---")) {
      flushList();
      elements.push(<hr key={key++} className="border-line my-4" />);
    } else {
      flushList();
      elements.push(
        <p key={key++} className="text-[13px] text-fg/90 leading-relaxed my-1.5">
          {renderInline(line)}
        </p>
      );
    }
  }
  flushList();

  return <div>{elements}</div>;
}

function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i} className="font-semibold text-fg">{part.slice(2, -2)}</strong>
        ) : (
          part
        )
      )}
    </>
  );
}

// ── Copy button ───────────────────────────────────────────────────────────────

function CopyButton({ text, className }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <button
      onClick={copy}
      className={cn(
        "text-[11px] transition-colors",
        copied ? "text-good" : "text-muted/60 hover:text-fg",
        className
      )}
    >
      {copied ? "copied ✓" : "copy"}
    </button>
  );
}

// ── History entry (collapsible) ───────────────────────────────────────────────

function HistoryCard({
  entry,
  onDelete,
}: {
  entry: HistoryEntry;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-panel border border-line rounded-xl overflow-hidden">
      {/* Header row — always visible */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-start justify-between gap-4 px-4 py-3.5 hover:bg-panel-2 transition-colors text-left group"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-muted">
              {entry.advisorLabel}
            </span>
            <span className="text-[11px] text-muted/60">·</span>
            <span className="text-[12px] text-muted">{formatDate(entry.date)}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {entry.roles.map((r, i) => (
              <span
                key={i}
                className="text-[11px] bg-panel-3 border border-line rounded px-1.5 py-0.5 text-fg/80"
              >
                {r.title} · {r.company}
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0 pt-0.5">
          {open && <CopyButton text={entry.output} />}
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            onKeyDown={(e) => e.key === "Enter" && (e.stopPropagation(), onDelete())}
            className="text-[11px] text-muted/50 hover:text-bad transition-colors"
          >
            delete
          </span>
          <span className="text-muted text-[11px] group-hover:text-fg transition-colors">
            {open ? "▴" : "▾"}
          </span>
        </div>
      </button>

      {/* Expanded body */}
      {open && (
        <div className="px-5 pb-5 pt-1 border-t border-line">
          <MarkdownOutput text={entry.output} />
        </div>
      )}
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

export function AdvisorsPanel({ jobs }: { jobs: JobDashboardRow[] }) {
  const [activeAdvisor, setActiveAdvisor] = useState("performance");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [output, setOutput] = useState("");
  const [status, setStatus] = useState<"idle" | "running" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [analyzedCount, setAnalyzedCount] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyOpen, setHistoryOpen] = useState(true);
  // Snapshot of which jobs were selected when the run started
  const analyzedRolesRef = useRef<Array<{ title: string; company: string }>>([]);
  const outputRef = useRef<HTMLDivElement>(null);

  // Load history from localStorage on mount
  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  const advisor = ADVISORS.find((a) => a.id === activeAdvisor)!;

  const filteredJobs = jobs
    .filter((j) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return j.title.toLowerCase().includes(q) || j.company.toLowerCase().includes(q);
    })
    .sort((a, b) => (b.blended_score ?? 0) - (a.blended_score ?? 0));

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(filteredJobs.map((j) => j.id)));
  const clearAll = () => setSelectedIds(new Set());

  const runAnalysis = useCallback(async () => {
    if (selectedIds.size === 0 || !advisor.available) return;

    // Snapshot the selected roles for history
    const selectedJobs = jobs.filter((j) => selectedIds.has(j.id));
    analyzedRolesRef.current = selectedJobs.map((j) => ({ title: j.title, company: j.company }));

    setStatus("running");
    setOutput("");
    setErrorMsg("");
    setAnalyzedCount(selectedIds.size);

    setTimeout(() => {
      outputRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);

    let finalOutput = "";

    try {
      const response = await fetch(advisor.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobIds: Array.from(selectedIds) }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: response.statusText }));
        throw new Error(err.error ?? `HTTP ${response.status}`);
      }

      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const raw = line.slice(6).trim();
          if (raw === "[DONE]") continue;
          try {
            const event = JSON.parse(raw);
            if (event.type === "content_block_delta" && event.delta?.type === "text_delta") {
              finalOutput += event.delta.text;
              setOutput(finalOutput);
            }
          } catch {}
        }
      }

      // Save to history
      const entry: HistoryEntry = {
        id: Date.now().toString(),
        date: new Date().toISOString(),
        advisorId: advisor.id,
        advisorLabel: advisor.label,
        roles: analyzedRolesRef.current,
        output: finalOutput,
      };
      const updated = [entry, ...history];
      setHistory(updated);
      saveHistory(updated);

      setStatus("done");
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setStatus("error");
    }
  }, [selectedIds, advisor, jobs, history]);

  const deleteHistoryEntry = (id: string) => {
    const updated = history.filter((e) => e.id !== id);
    setHistory(updated);
    saveHistory(updated);
  };

  const hasDescription = (j: JobDashboardRow) => {
    const p = j.raw_payload as Record<string, unknown> | null;
    return typeof p?.description === "string" && p.description.length > 50;
  };

  return (
    <div>
      {/* Page header */}
      <div className="flex items-start justify-between gap-4 mb-7 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold">Advisors</h1>
          <p className="text-[13px] text-muted mt-1">
            AI-powered analysis tools. Select an advisor, choose roles to analyze, and run.
          </p>
        </div>
        <div className="relative shrink-0 w-full sm:w-64">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted/60 pointer-events-none"
            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search roles…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-panel border border-line rounded-lg pl-8 pr-3 py-2 text-[13px] placeholder:text-muted/60 focus:outline-none focus:border-accent/50 transition-colors"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted/60 hover:text-fg transition-colors text-[11px]"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Advisor type picker */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
        {ADVISORS.map((a) => (
          <button
            key={a.id}
            onClick={() => a.available && setActiveAdvisor(a.id)}
            disabled={!a.available}
            className={cn(
              "text-left rounded-xl border p-4 transition-all",
              a.available
                ? activeAdvisor === a.id
                  ? "border-accent/60 bg-accent/8 ring-1 ring-accent/30"
                  : "border-line bg-panel hover:border-line/80 hover:bg-panel-2 cursor-pointer"
                : "border-line/50 bg-panel opacity-40 cursor-not-allowed"
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <span className={cn("text-[13px] font-semibold", activeAdvisor === a.id && a.available ? "text-accent" : "text-fg")}>
                {a.label}
              </span>
              {!a.available && (
                <span className="text-[10px] uppercase tracking-wider text-muted border border-line rounded px-1.5 py-0.5 shrink-0">
                  Soon
                </span>
              )}
            </div>
            <p className="text-[12px] text-muted mt-1.5 leading-relaxed">{a.description}</p>
          </button>
        ))}
      </div>

      {/* Two-column layout: selector + output */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px,1fr] gap-6 items-start">
        {/* ── Left: job selector ─────────────────────────────────────────── */}
        <div className="bg-panel border border-line rounded-xl overflow-hidden">
          <div className="px-4 pt-3.5 pb-3 border-b border-line">
            <div className="flex items-center justify-between">
              <span className="text-[12px] uppercase tracking-wider font-semibold text-muted">
                Select Roles
                {search && (
                  <span className="ml-1.5 normal-case font-normal text-[11px] text-muted/70">
                    — filtered
                  </span>
                )}
              </span>
              <div className="flex gap-2 text-[12px] text-muted">
                <button onClick={selectAll} className="hover:text-fg transition-colors">
                  All ({filteredJobs.length})
                </button>
                <span className="text-line">·</span>
                <button onClick={clearAll} className="hover:text-fg transition-colors">
                  Clear
                </button>
              </div>
            </div>
          </div>

          <div className="max-h-[520px] overflow-y-auto divide-y divide-line">
            {filteredJobs.length === 0 ? (
              <p className="p-4 text-[13px] text-muted text-center">No roles match your search.</p>
            ) : (
              filteredJobs.map((j) => {
                const checked = selectedIds.has(j.id);
                const hasDes = hasDescription(j);
                return (
                  <label
                    key={j.id}
                    className={cn(
                      "flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors",
                      checked ? "bg-accent/6" : "hover:bg-panel-2"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(j.id)}
                      className="mt-0.5 accent-[hsl(var(--accent))] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className={cn("text-[13px] font-medium leading-snug", checked ? "text-fg" : "text-fg/90")}>
                          {j.title}
                        </span>
                        {j.blended_score != null && (
                          <span className={cn("shrink-0 text-[11px] font-semibold px-1.5 py-0.5 rounded border", DECISION_COLORS[j.decision ?? "skip"])}>
                            {j.blended_score.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className="text-[12px] text-muted">{j.company}</span>
                        {j.decision && (
                          <span className={cn("text-[10px] px-1.5 py-0.5 rounded border", DECISION_COLORS[j.decision])}>
                            {DECISION_LABELS[j.decision] ?? j.decision}
                          </span>
                        )}
                        {!hasDes && <span className="text-[10px] text-muted/60">no JD</span>}
                      </div>
                    </div>
                  </label>
                );
              })
            )}
          </div>

          <div className="px-4 py-3 border-t border-line bg-panel-2">
            <button
              onClick={runAnalysis}
              disabled={selectedIds.size === 0 || status === "running"}
              className={cn(
                "w-full rounded-lg py-2.5 text-[13px] font-semibold transition-all",
                selectedIds.size === 0 || status === "running"
                  ? "bg-panel-3 text-muted cursor-not-allowed"
                  : "bg-accent text-bg hover:bg-accent/90 active:scale-[0.98]"
              )}
            >
              {status === "running"
                ? "Analyzing…"
                : selectedIds.size === 0
                ? "Select roles to analyze"
                : `Analyze ${selectedIds.size} role${selectedIds.size > 1 ? "s" : ""}`}
            </button>
          </div>
        </div>

        {/* ── Right: output ──────────────────────────────────────────────── */}
        <div ref={outputRef} className="min-h-[300px]">
          {status === "idle" && (
            <div className="bg-panel border border-line rounded-xl p-8 text-center h-full flex flex-col items-center justify-center gap-3 min-h-[300px]">
              <div className="text-3xl">🧠</div>
              <p className="text-[13px] text-muted max-w-xs">
                Select one or more roles from the list, then click{" "}
                <strong className="text-fg">Analyze</strong> to run the {advisor.label}.
              </p>
            </div>
          )}

          {(status === "running" || status === "done") && (
            <div className="bg-panel border border-line rounded-xl p-5 md:p-6">
              <div className="flex items-center justify-between mb-5 pb-4 border-b border-line">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-muted">{advisor.label}</p>
                  <p className="text-[13px] text-fg mt-0.5">
                    {status === "running"
                      ? `Analyzing ${analyzedCount} role${analyzedCount > 1 ? "s" : ""}…`
                      : `Analysis complete · ${analyzedCount} role${analyzedCount > 1 ? "s" : ""}`}
                  </p>
                </div>
                {status === "done" && (
                  <div className="flex items-center gap-3">
                    <CopyButton text={output} />
                    <button
                      onClick={() => { setStatus("idle"); setOutput(""); }}
                      className="text-[12px] text-muted hover:text-fg transition-colors"
                    >
                      ✕ Clear
                    </button>
                  </div>
                )}
              </div>

              <div>
                {output ? (
                  <MarkdownOutput text={output} />
                ) : (
                  <div className="flex items-center gap-2 text-[13px] text-muted">
                    <span className="inline-block w-2 h-2 rounded-full bg-accent animate-pulse" />
                    Starting analysis…
                  </div>
                )}
                {status === "running" && output && (
                  <span className="inline-block w-0.5 h-4 bg-accent ml-0.5 animate-pulse align-middle" />
                )}
              </div>
            </div>
          )}

          {status === "error" && (
            <div className="bg-panel border border-bad/30 rounded-xl p-5 md:p-6">
              <p className="text-[13px] font-semibold text-bad mb-1">Analysis failed</p>
              <p className="text-[13px] text-muted">{errorMsg}</p>
              {errorMsg.includes("ANTHROPIC_API_KEY") && (
                <div className="mt-3 p-3 bg-panel-2 rounded-lg border border-line">
                  <p className="text-[12px] text-muted font-mono">
                    Add to <code>.env.local</code>: <span className="text-fg">ANTHROPIC_API_KEY=sk-ant-…</span>
                  </p>
                  <p className="text-[12px] text-muted mt-1 font-mono">
                    Then add to Vercel: <span className="text-fg">vercel env add ANTHROPIC_API_KEY</span>
                  </p>
                </div>
              )}
              <button onClick={() => setStatus("idle")} className="mt-3 text-[12px] text-muted hover:text-fg transition-colors">
                ← Back
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Previous Analyses ─────────────────────────────────────────────────── */}
      {history.length > 0 && (
        <div className="mt-10">
          <button
            onClick={() => setHistoryOpen((v) => !v)}
            className="w-full flex items-center justify-between mb-3 group"
          >
            <span className="text-[13px] uppercase tracking-wider font-semibold text-muted group-hover:text-fg transition-colors">
              Previous Analyses
              <span className="ml-2 normal-case font-normal text-[12px]">({history.length})</span>
            </span>
            <span className="text-muted text-[11px] group-hover:text-fg transition-colors">
              {historyOpen ? "▴" : "▾"}
            </span>
          </button>

          {historyOpen && (
            <div className="space-y-2.5">
              {history.map((entry) => (
                <HistoryCard
                  key={entry.id}
                  entry={entry}
                  onDelete={() => deleteHistoryEntry(entry.id)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
