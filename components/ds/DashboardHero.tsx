"use client";

import Link from "next/link";
import { cn } from "@/components/ui/cn";

interface SignalProps {
  value: string | number;
  label: string;
  href?: string;
}

interface DashboardHeroProps {
  heading: string;
  eyebrow?: string;
  subtitle?: string;
  signal?: SignalProps;
  meta?: string;
  variant?: "brand" | "panel";
  className?: string;
}

export function DashboardHero({
  heading,
  eyebrow,
  subtitle,
  signal,
  meta,
  variant = "brand",
  className,
}: DashboardHeroProps) {
  const isBrand = variant === "brand";

  return (
    <div
      className={cn(
        "rounded-2xl mb-7 px-6 py-5 md:px-9 md:py-8",
        isBrand ? "bg-[#0a102a]" : "bg-white border border-[#eeeeee]",
        className
      )}
    >
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-2 md:gap-8">

        {/* Left — eyebrow + heading + subtitle */}
        <div className="flex-1 min-w-0">
          {eyebrow && (
            <p
              className="text-[9px] uppercase tracking-[0.20em] font-medium mb-2.5"
              style={{ color: isBrand ? "rgba(255,255,255,0.38)" : "#9aa0b2" }}
            >
              {eyebrow}
            </p>
          )}

          <h1
            className="text-[1.6rem] md:text-[2rem] font-semibold leading-[1.15]"
            style={{
              color: isBrand ? "#ffffff" : "#0a102a",
              letterSpacing: "-0.02em",
            }}
          >
            {heading}
          </h1>

          {subtitle && (
            <p
              className="mt-2 text-[13px] truncate"
              style={{ color: isBrand ? "rgba(255,255,255,0.42)" : "#9aa0b2" }}
            >
              {subtitle}
            </p>
          )}
        </div>

        {/* Right — signal. On mobile: separator + stacked below. */}
        {signal && (
          <div
            className="shrink-0 md:text-right mt-5 pt-5 border-t md:mt-0 md:pt-0 md:border-0"
            style={{ borderColor: isBrand ? "rgba(255,255,255,0.08)" : "#eeeeee" }}
          >
            <SignalContent signal={signal} isBrand={isBrand} />
          </div>
        )}
      </div>

      {/* Meta — deeply muted operational context */}
      {meta && (
        <p
          className="mt-4 text-[11px]"
          style={{ color: isBrand ? "rgba(255,255,255,0.25)" : "#b4b8c6" }}
        >
          {meta}
        </p>
      )}
    </div>
  );
}

function SignalContent({
  signal,
  isBrand,
}: {
  signal: SignalProps;
  isBrand: boolean;
}) {
  const numberColor = isBrand ? "rgba(255,255,255,0.96)" : "#3863f6";
  const labelColor = isBrand ? "rgba(255,255,255,0.38)" : "#9aa0b2";

  const numberEl = (
    <p
      className="text-[2.6rem] md:text-[3.2rem] font-bold leading-none tabular-nums"
      style={{ color: numberColor, letterSpacing: "-0.03em" }}
    >
      {signal.value}
    </p>
  );

  return (
    <>
      {signal.href ? (
        <Link
          href={signal.href}
          className="inline-block hover:opacity-70 transition-opacity duration-200"
        >
          {numberEl}
        </Link>
      ) : (
        numberEl
      )}
      <p
        className="mt-1.5 text-[11px] tracking-[0.04em]"
        style={{ color: labelColor }}
      >
        {signal.label}
      </p>
    </>
  );
}
