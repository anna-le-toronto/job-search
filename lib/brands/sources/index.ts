import "server-only";
import type { BrandRow, ScanResult } from "../types";
import { fetchGreenhouse } from "./greenhouse";
import { fetchLever } from "./lever";
import { fetchAshby } from "./ashby";
import { fetchGeneric, fetchWorkday } from "./generic";

/**
 * Dispatch a brand scan to the right source based on its configured ATS.
 * Every source returns a ScanResult, never throws — the scanner expects
 * `status` to be the single source of truth.
 */
export async function scanBrand(brand: BrandRow): Promise<ScanResult> {
  switch (brand.ats_provider) {
    case "greenhouse":
      return fetchGreenhouse(brand.ats_token ?? "");
    case "lever":
      return fetchLever(brand.ats_token ?? "");
    case "ashby":
      return fetchAshby(brand.ats_token ?? "");
    case "workday":
      return fetchWorkday();
    case "generic":
    default:
      return fetchGeneric();
  }
}
