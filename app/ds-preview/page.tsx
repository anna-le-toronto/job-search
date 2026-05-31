"use client";

/**
 * Design System Preview — Phase 1 (Refined)
 * Reviewed against: calmness, restraint, whitespace, premium feel, editorial composition.
 */

import { DashboardHero } from "@/components/ds/DashboardHero";
import { RecommendationCard, type RecommendationTier } from "@/components/ds/RecommendationCard";
import { ExpandableLogicPanel } from "@/components/ds/ExpandableLogicPanel";
import { StickyExecutionBar } from "@/components/ds/StickyExecutionBar";

// ── Data ──────────────────────────────────────────────────────────────────────

const TIERS: RecommendationTier[] = [
  {
    id: "apply_now",
    label: "Apply Now",
    value: "8.4",
    tone: "good",
    evidence: [
      "Full P&L ownership — DTC, marketplace, wholesale all in scope",
      "Reports to CGO — direct VP path within 18 months",
      "Company score 8.7 · well-funded, stable leadership team",
    ],
  },
  {
    id: "apply_week",
    label: "Apply This Week",
    value: "7.1",
    tone: "neutral",
  },
  {
    id: "verify_first",
    label: "Verify First",
    value: "6.2",
    tone: "mid",
  },
  {
    id: "skip",
    label: "Skip",
    value: "—",
    tone: "bad",
  },
];

const WHY_IT_FITS = [
  { text: "Full P&L ownership — DTC, marketplace, wholesale all in scope", tone: "good" as const },
  { text: "Reports directly to CGO — strategic seat at the table", tone: "good" as const },
  { text: "Health & wellness vertical — strongest industry fit in portfolio", tone: "good" as const },
  { text: "Remote-first with Toronto team — zero relocation friction", tone: "good" as const },
  { text: "Comp not disclosed — estimated $180–210K based on stage and title", tone: "mid" as const },
];

const COMPANY_SIGNALS = [
  { text: "Series B · $42M raised · 18-month runway confirmed", tone: "good" as const },
  { text: "Glassdoor 4.2 · Recommend to friend 78%", tone: "good" as const },
  { text: "CEO approval 71% — stable, product-founder background", tone: "good" as const },
  { text: "Recent VP Marketing departure — verify before applying", tone: "mid" as const },
];

const SCORE_BREAKDOWN = [
  { label: "Role Fit", value: 8.1, weight: "50%" },
  { label: "Company", value: 8.7, weight: "50%" },
  { label: "Blended", value: 8.4 },
];

const CREDIBILITY = [
  { text: "Posted 6 days ago — fresh, not a ghost job", tone: "good" as const },
  { text: "JD names tech stack, team size (4 direct reports), and reporting line", tone: "good" as const },
  { text: "Cross-posted Indeed + LinkedIn — confirms active search", tone: "neutral" as const },
];

// ─────────────────────────────────────────────────────────────────────────────

export default function DSPreviewPage() {
  return (
    <main
      className="max-w-[680px] mx-auto px-5 pt-7"
      style={{ paddingBottom: "max(100px, env(safe-area-inset-bottom, 100px))" }}
    >

      {/* ── 1. DashboardHero ─────────────────────────────────────────── */}
      <DashboardHero
        eyebrow="Weekly refresh · Sat May 23"
        heading="Director, E-commerce & Performance Marketing"
        subtitle="Toronto · Dual-scored · Persistent history"
        signal={{
          value: "39",
          label: "roles to act on",
          href: "/?tab=apply",
        }}
        meta="Sat May 23 · 9:41 AM"
      />

      {/* ── Section label ────────────────────────────────────────────── */}
      <p className="text-[9px] uppercase tracking-[0.22em] font-medium text-[#b4b8c6] mb-4">
        Apply Now · 3 roles
      </p>

      {/* ── Primary card ─────────────────────────────────────────────── */}
      <article className="bg-white border border-[#eeeeee] rounded-2xl p-5 md:p-6 mb-4 shadow-[0_2px_12px_rgba(0,0,0,0.05)]">

        {/* Identity */}
        <div>
          <h3
            className="text-[17px] font-semibold text-[#0d1128] leading-snug"
            style={{ letterSpacing: "-0.01em" }}
          >
            Director, E-commerce{" "}
            <span className="text-[#9aa0b2] font-normal">· Mars Food</span>
          </h3>
          <p className="mt-2 text-[12px] text-[#9aa0b2]">
            Toronto, ON · Remote eligible · Posted May 17
          </p>
          {/* Effort/ROI — inline text, no chips */}
          <p className="mt-1 text-[12px] text-[#9aa0b2]">
            Low effort · High ROI
          </p>
        </div>

        {/* ── RecommendationCard ──────────────────────────────────────── */}
        <div className="mt-5">
          <RecommendationCard
            tiers={TIERS}
            defaultSelected="apply_now"
            systemRecommendation="apply_now"
            onOverride={(id) => console.log("Override:", id)}
          />
        </div>

        {/* ── ExpandableLogicPanel rows ────────────────────────────────── */}
        <ExpandableLogicPanel
          label="Why the Role Fits"
          summary="4 alignment signals"
          summaryTone="good"
          evidence={WHY_IT_FITS}
        />

        <ExpandableLogicPanel
          label="Score Breakdown"
          summary="8.4 / 10"
          summaryTone="good"
          breakdown={SCORE_BREAKDOWN}
        />

        <ExpandableLogicPanel
          label="Company Intel"
          summary="Glassdoor 4.2 · Series B"
          summaryTone="good"
          evidence={COMPANY_SIGNALS}
        />

        <ExpandableLogicPanel
          label="Posting Credibility"
          summary="Clean"
          summaryTone="good"
          evidence={CREDIBILITY}
        />

        {/* Apply CTA */}
        <div className="mt-5 pt-4 border-t border-[#eeeeee]">
          <a
            href="https://indeed.com"
            target="_blank"
            rel="noopener"
            className="flex sm:inline-flex items-center justify-center gap-1 px-5 py-3 bg-[#3863f6] text-white rounded-full text-[13px] font-semibold tracking-[0.01em] hover:opacity-90 active:scale-[0.97] active:opacity-80 transition-all duration-150"
          >
            Apply on Indeed — Mars Food
            <span className="opacity-70 ml-0.5">→</span>
          </a>
        </div>
      </article>

      {/* ── Secondary cards — collapsed rhythm ──────────────────────── */}
      <article className="bg-white border border-[#eeeeee] rounded-2xl p-5 mb-3 shadow-[0_1px_6px_rgba(0,0,0,0.04)] opacity-55">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h3
              className="text-[15px] font-semibold text-[#0d1128]"
              style={{ letterSpacing: "-0.01em" }}
            >
              VP Growth Marketing{" "}
              <span className="text-[#9aa0b2] font-normal">· Mammoth Brands</span>
            </h3>
            <p className="mt-1.5 text-[12px] text-[#9aa0b2]">Remote Canada · Posted May 19</p>
          </div>
          <span className="shrink-0 text-[12px] font-semibold text-[#3863f6] tabular-nums mt-0.5">
            7.8
          </span>
        </div>
      </article>

      <article className="bg-white border border-[#eeeeee] rounded-2xl p-5 mb-4 shadow-[0_1px_6px_rgba(0,0,0,0.04)] opacity-30">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h3
              className="text-[15px] font-semibold text-[#0d1128]"
              style={{ letterSpacing: "-0.01em" }}
            >
              Director, DTC & Ecommerce{" "}
              <span className="text-[#9aa0b2] font-normal">· Alleyoop</span>
            </h3>
            <p className="mt-1.5 text-[12px] text-[#9aa0b2]">Toronto, ON · Posted May 21</p>
          </div>
          <span className="shrink-0 text-[12px] font-semibold text-[#9aa0b2] tabular-nums mt-0.5">
            7.1
          </span>
        </div>
      </article>

      {/* ── StickyExecutionBar ───────────────────────────────────────── */}
      <StickyExecutionBar
        action={{
          label: "Apply on Indeed — Mars Food →",
          href: "https://indeed.com",
          successLabel: "✓ Opening Indeed",
        }}
        status="Scored May 23 · 9:41 AM"
      />
    </main>
  );
}
