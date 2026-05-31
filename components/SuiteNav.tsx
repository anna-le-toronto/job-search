"use client";

import { usePathname } from "next/navigation";
import { cn } from "./ui/cn";

/**
 * Cross-app top nav — links the Indeed Search and Market Intel deployments
 * together as sister tools in one research suite. Identical copy lives in
 * market-intel/components/SuiteNav.tsx so the bar feels uniform across both
 * apps. Keep the two files in sync when editing.
 *
 * Active detection uses the current pathname so any page in this app can
 * render the nav without passing an explicit `active` prop.
 */

const SUITE_LINKS = [
  {
    key: "jobs",
    label: "Job Search",
    href: "/",
    /** Match: root and any tab= params, but NOT /advisors */
    matchPath: (p: string) => p === "/" || (p.startsWith("/") && !p.startsWith("/advisors")),
  },
  {
    key: "advisors",
    label: "Advisors",
    href: "/advisors",
    matchPath: (p: string) => p.startsWith("/advisors"),
  },
  {
    key: "reverse",
    label: "Reverse",
    href: "/reverse",
    matchPath: (p: string) => p.startsWith("/reverse"),
  },
  {
    key: "triggers",
    label: "Triggers",
    href: "/triggers",
    matchPath: (p: string) => p.startsWith("/triggers"),
  },
  {
    key: "intel",
    label: "Company Research",
    href: "https://cpg-company-research-app.vercel.app/",
    matchPath: (_p: string) => false,
  },
  {
    key: "vendors",
    label: "Vendor Credibility",
    href: "https://vendor-credibility.vercel.app/",
    matchPath: (_p: string) => false,
  },
] as const;

export type SuiteAppKey = (typeof SUITE_LINKS)[number]["key"];

export function SuiteNav({ active }: { active?: SuiteAppKey }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Research suite"
      className="bg-white border-b border-line sticky top-0 z-20"
    >
      <div className="max-w-[1040px] mx-auto px-4 md:px-5 h-11 md:h-12 flex items-center gap-3">
        <span className="text-[10px] md:text-[11px] uppercase tracking-[0.14em] font-semibold text-[#7a8199] whitespace-nowrap shrink-0">
          Suite
        </span>
        {/* Scrollable on mobile — links overflow-x without wrapping */}
        <ul className="flex items-center gap-0.5 overflow-x-auto scrollbar-none -mr-4 pr-4 md:mr-0 md:pr-0">
          {SUITE_LINKS.map((link) => {
            // Explicit prop wins; otherwise auto-detect from pathname
            const isActive =
              active != null
                ? link.key === active
                : link.matchPath(pathname);
            return (
              <li key={link.key} className="shrink-0">
                <a
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center rounded-full px-2.5 md:px-3 py-2 text-xs md:text-[13px] font-medium transition-colors whitespace-nowrap",
                    isActive
                      ? "bg-[#3863f6] text-white"
                      : "text-[#0a102a] hover:bg-[#f4f4f4]"
                  )}
                >
                  {link.label}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
