import { NextResponse } from "next/server";
import { fetchActiveBrands, fetchBrandBySlug } from "@/lib/brands/queries";
import { runBrandScan, runBrandScans } from "@/lib/brands/scanner";

/**
 * POST /api/brands/scan
 *
 * Scans one or all active brands. Persists an append-only snapshot row
 * per scan attempt (including failures, so the UI can explain itself).
 *
 * Body:
 *   { "slug": "olipop" }   — scan a single brand
 *   {}                     — scan all active brands
 *
 * Auth: shared secret via `Authorization: Bearer <REFRESH_API_SECRET>`.
 *
 * Returns:
 *   { "scanned": N, "outcomes": ScanOutcome[] }
 */
export const runtime = "nodejs";
export const maxDuration = 60; // Next.js route — long enough for a fan-out.

export async function POST(req: Request) {
  const secret = process.env.REFRESH_API_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Server misconfigured: REFRESH_API_SECRET not set" },
      { status: 500 }
    );
  }
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (token !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { slug?: unknown } = {};
  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === "object") body = parsed as { slug?: unknown };
  } catch {
    // Empty body is valid — scan all.
  }

  try {
    if (typeof body.slug === "string" && body.slug.length > 0) {
      const brand = await fetchBrandBySlug(body.slug);
      if (!brand) {
        return NextResponse.json(
          { error: `Unknown brand slug: ${body.slug}` },
          { status: 404 }
        );
      }
      const outcome = await runBrandScan(brand);
      return NextResponse.json({ scanned: 1, outcomes: [outcome] });
    }

    const brands = await fetchActiveBrands();
    if (brands.length === 0) {
      return NextResponse.json(
        { error: "No active brands. Run POST /api/brands/seed first." },
        { status: 400 }
      );
    }
    const outcomes = await runBrandScans(brands);
    return NextResponse.json({ scanned: outcomes.length, outcomes });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
