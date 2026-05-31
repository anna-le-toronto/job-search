"use client";

import { useState, useRef, useCallback } from "react";
import { cn } from "@/components/ui/cn";

// ── Markdown renderer (shared pattern from AdvisorsPanel) ────────────────────

function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i} className="font-semibold text-fg">
            {part.slice(2, -2)}
          </strong>
        ) : (
          part
        )
      )}
    </>
  );
}

function MarkdownOutput({ text }: { text: string }) {
  if (!text) return null;
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let listBuffer: string[] = [];
  let key = 0;

  const flushList = () => {
    if (listBuffer.length === 0) return;
    elements.push(
      <ul key={key++} className="list-disc list-inside space-y-1 my-2">
        {listBuffer.map((item, i) => (
          <li key={i} className="text-[13px] text-fg/90 leading-relaxed">
            {renderInline(item)}
          </li>
        ))}
      </ul>
    );
    listBuffer = [];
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
    } else if (line.startsWith("SEARCH: ")) {
      // Render search queries as a pill/code block
      flushList();
      elements.push(
        <div key={key++} className="my-1.5">
          <code className="inline-flex items-center gap-1.5 bg-panel-3 border border-line rounded-lg px-3 py-1.5 text-[12px] text-fg/90 font-mono">
            <span className="text-accent text-[10px] font-sans font-semibold uppercase tracking-wider shrink-0">search</span>
            {line.slice(8)}
          </code>
        </div>
      );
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

// ── Copy button ───────────────────────────────────────────────────────────────

function CopyButton({ text, className }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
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

// ── Scout job card ────────────────────────────────────────────────────────────

interface ScoutJob {
  title: string;
  company: string;
  location: string | null;
  via: string | null;
  applyUrl: string | null;
  postedAt: string | null;
}

function ScoutJobCard({ job }: { job: ScoutJob }) {
  return (
    <div className="bg-panel border border-line rounded-xl p-4 flex flex-col gap-2.5">
      <div>
        <p className="text-[13px] font-semibold text-fg leading-snug">{job.title}</p>
        <p className="text-[12px] text-muted mt-0.5">{job.company}</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted/70">
        {job.location && <span>{job.location}</span>}
        {job.postedAt && <span>{job.postedAt}</span>}
        {job.via && <span>via {job.via}</span>}
      </div>
      {job.applyUrl && (
        <a
          href={job.applyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="self-start text-[11px] font-medium text-accent hover:underline"
        >
          View →
        </a>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

type Status = "idle" | "running" | "done" | "error";

export function ReversePanel() {
  const [url, setUrl] = useState("");
  const [showPaste, setShowPaste] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [output, setOutput] = useState("");
  const [scoutJobs, setScoutJobs] = useState<ScoutJob[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const outputRef = useRef<HTMLDivElement>(null);

  const canRun = (url.trim().length > 0 || pastedText.trim().length > 0) && status !== "running";

  const run = useCallback(async () => {
    if (!canRun) return;
    setStatus("running");
    setOutput("");
    setScoutJobs([]);
    setErrorMsg("");

    setTimeout(() => outputRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);

    try {
      const response = await fetch("/api/reverse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), pastedText: pastedText.trim() }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: response.statusText }));
        throw new Error(err.error ?? `HTTP ${response.status}`);
      }

      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const raw = line.slice(6).trim();

          // Scout results special event
          if (raw.startsWith("[SCOUT_RESULTS]")) {
            try {
              const parsed = JSON.parse(raw.slice("[SCOUT_RESULTS]".length).trim());
              setScoutJobs(parsed.jobs ?? []);
            } catch {}
            continue;
          }

          if (raw === "[DONE]") continue;

          try {
            const event = JSON.parse(raw);
            if (event.type === "content_block_delta" && event.delta?.type === "text_delta") {
              accumulated += event.delta.text;
              setOutput(accumulated);
            }
          } catch {}
        }
      }

      setStatus("done");
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setStatus("error");
    }
  }, [url, pastedText, canRun]);

  const reset = () => {
    setStatus("idle");
    setOutput("");
    setScoutJobs([]);
    setErrorMsg("");
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-7">
        <h1 className="text-xl font-semibold">Reverse</h1>
        <p className="text-[13px] text-muted mt-1">
          Drop any job posting URL. Get a company intelligence brief and a scout list of similar open roles.
        </p>
      </div>

      {/* Input card */}
      <div className="bg-panel border border-line rounded-xl p-5 mb-6">
        <label className="block text-[12px] uppercase tracking-wider font-semibold text-muted mb-2">
          Job Posting URL
        </label>
        <div className="flex gap-2">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && run()}
            placeholder="https://jobs.ashbyhq.com/company/job-id"
            className="flex-1 bg-panel-3 border border-line rounded-lg px-3 py-2.5 text-[13px] placeholder:text-muted/50 focus:outline-none focus:border-accent/50 transition-colors font-mono"
          />
          <button
            onClick={run}
            disabled={!canRun}
            className={cn(
              "px-5 py-2.5 rounded-lg text-[13px] font-semibold transition-all shrink-0",
              canRun
                ? "bg-accent text-bg hover:bg-accent/90 active:scale-[0.98]"
                : "bg-panel-3 text-muted cursor-not-allowed"
            )}
          >
            {status === "running" ? "Analyzing…" : "Analyze"}
          </button>
        </div>

        {/* Toggle for pasting JD text */}
        <button
          onClick={() => setShowPaste((v) => !v)}
          className="mt-2.5 text-[11px] text-muted/60 hover:text-muted transition-colors"
        >
          {showPaste ? "▾ hide description paste" : "▸ paste job description (fallback / JS-rendered pages)"}
        </button>
        {showPaste && (
          <textarea
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder="Paste the full job description here if the URL alone doesn't fetch well (e.g. LinkedIn, Ashby closed postings)…"
            rows={6}
            className="mt-2.5 w-full bg-panel-3 border border-line rounded-lg px-3 py-2.5 text-[13px] placeholder:text-muted/50 focus:outline-none focus:border-accent/50 transition-colors resize-y"
          />
        )}

        {/* Supported sources legend */}
        <p className="mt-3 text-[11px] text-muted/50">
          Works best with: <span className="text-muted/80">Ashby · Greenhouse · most ATS job boards</span>.
          For LinkedIn or closed postings, paste the JD text.
        </p>
      </div>

      {/* Output */}
      <div ref={outputRef}>
        {status === "idle" && (
          <div className="bg-panel border border-line rounded-xl p-10 text-center flex flex-col items-center gap-3">
            <div className="text-3xl">🔍</div>
            <p className="text-[13px] text-muted max-w-sm">
              Paste a job posting URL from any company — even outside your usual search — and get a
              company deep-dive plus a scout list of similar open roles.
            </p>
          </div>
        )}

        {(status === "running" || status === "done") && (
          <div className="space-y-6">
            {/* Analysis panel */}
            <div className="bg-panel border border-line rounded-xl p-5 md:p-6">
              <div className="flex items-center justify-between mb-5 pb-4 border-b border-line">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-muted">
                    Reverse Intelligence
                  </p>
                  <p className="text-[13px] text-fg mt-0.5">
                    {status === "running" ? "Analyzing posting…" : "Analysis complete"}
                  </p>
                </div>
                {status === "done" && (
                  <div className="flex items-center gap-3">
                    <CopyButton text={output} />
                    <button onClick={reset} className="text-[12px] text-muted hover:text-fg transition-colors">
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

            {/* Scout results */}
            {(scoutJobs.length > 0 || status === "running") && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[12px] uppercase tracking-wider font-semibold text-muted">
                    Similar Open Roles
                    {scoutJobs.length > 0 && (
                      <span className="ml-1.5 normal-case font-normal text-[11px]">
                        ({scoutJobs.length} found)
                      </span>
                    )}
                  </p>
                  {status === "running" && scoutJobs.length === 0 && (
                    <span className="text-[11px] text-muted/60 flex items-center gap-1.5">
                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                      Scouting…
                    </span>
                  )}
                </div>
                {scoutJobs.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {scoutJobs.map((job, i) => (
                      <ScoutJobCard key={i} job={job} />
                    ))}
                  </div>
                ) : status === "running" ? (
                  <div className="bg-panel border border-line rounded-xl p-4 text-[13px] text-muted/60 text-center">
                    Running SerpAPI searches in parallel…
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}

        {status === "error" && (
          <div className="bg-panel border border-bad/30 rounded-xl p-5">
            <p className="text-[13px] font-semibold text-bad mb-1">Analysis failed</p>
            <p className="text-[13px] text-muted">{errorMsg}</p>
            <button onClick={reset} className="mt-3 text-[12px] text-muted hover:text-fg transition-colors">
              ← Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
