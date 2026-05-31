import { buildEmailHtml } from "@/lib/email/resend";
import { NextResponse } from "next/server";

export async function GET() {
  const html = buildEmailHtml({
    title: "3 Apply Now · 2 Apply This Week · 1 Verify First",
    subtitle: "Job Search · Weekly Digest",
    kpiSummary: "3 Apply Now  ·  2 Apply This Week  ·  1 Verify First  ·  4 in pipeline",
    analysisMarkdown: `## Apply Now

- **Director, E-commerce at Mars Food** · 8.4 / 10 — Full P&L ownership, reports to CGO, Series B well-funded
- **VP Growth Marketing at Mammoth Brands** · 8.1 / 10 — Remote Canada, health & wellness vertical
- **Director, DTC & Ecommerce at Alleyoop** · 8.0 / 10 — Toronto-based, strong founder team

## Apply This Week

- **Head of Ecommerce at Nudestix** · 7.6 / 10 — Comp not disclosed, estimated $170–190K
- **Director Performance Marketing at BIXI** · 7.2 / 10 — Hybrid Toronto, strong brand equity

## Verify First

- **Director, Digital Marketing at Knix** · 6.8 / 10 — Recent VP departure flagged — verify before applying

---

**Advisor note:** Mars Food is the clear standout this week. P&L scope and reporting line are exactly what you're targeting. Move quickly — posted 6 days ago and cross-posted on LinkedIn.`,
    ctaUrl: "https://indeed-search-app.vercel.app/?tab=apply",
    ctaLabel: "Open Dashboard →",
  });

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html" },
  });
}
