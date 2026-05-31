import { NextResponse } from "next/server";
import { BRAND_SEEDS } from "@/lib/brands/seed";
import { upsertBrandSeeds } from "@/lib/brands/queries";

/**
 * POST /api/brands/seed
 *
 * Upserts the BRAND_SEEDS list into the `brands` table. Safe to re-run;
 * upserts are keyed on slug. Use after schema migration or whenever
 * BRAND_SEEDS is edited.
 *
 * Auth: same shared-secret pattern as /api/refresh.
 */
export const runtime = "nodejs";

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

  try {
    const { upserted } = await upsertBrandSeeds(BRAND_SEEDS);
    return NextResponse.json({ upserted, total: BRAND_SEEDS.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
