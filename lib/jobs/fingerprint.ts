import { createHash } from "crypto";

/**
 * Deterministic fingerprint for dedup.
 *
 * Design goal: the SAME posting re-surfacing next week hashes to the same
 * fingerprint, even if Indeed shuffles tracking params or capitalizes things
 * differently. But TWO DIFFERENT jobs (same title at same company, different
 * location or different role) must hash differently.
 *
 * Inputs to the hash: normalized(title) | normalized(company) |
 *                     normalized(location) | canonicalized(url)
 *
 * We deliberately include the URL because:
 *   - Indeed job IDs are in the URL and are stable for a given posting
 *   - If URL is absent we still produce a stable hash from title+company+location
 */

const COMPANY_SUFFIX_RE =
  /\b(incorporated|inc|ltd|limited|llc|l\.l\.c|llp|corp|corporation|co|company|plc|gmbh|ag|s\.a|pte|pty)\.?\s*$/i;

const TITLE_ABBREVIATIONS: Array<[RegExp, string]> = [
  [/\bsr\.?\b/gi, "senior"],
  [/\bjr\.?\b/gi, "junior"],
  [/\bmgr\.?\b/gi, "manager"],
  [/\bdir\.?\b/gi, "director"],
  [/\bvp\b/gi, "vp"],
  [/\be[-\s]?commerce\b/gi, "ecommerce"],
  [/\bd2c\b/gi, "dtc"],
  [/\band\b/gi, "&"],
];

const LOCATION_REMOTE_RE = /\b(remote|work from home|wfh|anywhere)\b/i;

// Tracking / noise params to strip from source URLs before canonicalizing.
const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "fbclid",
  "gclid",
  "msclkid",
  "ref",
  "referer",
  "referrer",
  "source",   // Indeed uses ?source= sometimes
  "mo",       // Indeed's mobile marker
  "vjs",      // Indeed
  "from",
]);

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u2018\u2019\u201C\u201D]/g, "'")  // smart quotes → straight
    .replace(/[^\p{L}\p{N}\s&'./-]/gu, " ")       // drop punctuation except a few
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeCompany(company: string): string {
  let c = normalizeText(company);
  // Strip one trailing legal suffix. Loop once in case of double suffix ("Inc Ltd").
  for (let i = 0; i < 2; i++) {
    const stripped = c.replace(COMPANY_SUFFIX_RE, "").trim();
    if (stripped === c) break;
    c = stripped;
  }
  // Drop trailing punctuation left over.
  return c.replace(/[.,\-\s]+$/g, "").trim();
}

export function normalizeTitle(title: string): string {
  let t = normalizeText(title);
  for (const [re, replacement] of TITLE_ABBREVIATIONS) {
    t = t.replace(re, replacement);
  }
  // Collapse again after substitutions.
  return t.replace(/\s+/g, " ").trim();
}

export function normalizeLocation(location: string | null | undefined): string {
  if (!location) return "";
  // Strip parenthetical remote/hybrid qualifiers before normalizing.
  // e.g. "Toronto, ON (Remote Canada)" → "Toronto, ON"
  // This prevents "Toronto, ON (Remote Canada)" and "Toronto, Ontario, Canada"
  // from hashing differently just because of the remote suffix.
  const withoutParens = location.replace(/\([^)]*\)/g, "").trim();
  const t = normalizeText(withoutParens || location);
  if (!t || LOCATION_REMOTE_RE.test(t)) return "remote";
  // "Toronto, ON, Canada" → "toronto on canada" — leave as-is; different
  // jobs in different cities at same company should hash differently.
  return t;
}

/**
 * Canonicalize a URL:
 *   - force https
 *   - drop tracking query params
 *   - drop fragment
 *   - lowercase host
 *   - strip trailing slash
 * Returns "" for invalid URLs (so fingerprint still works from title+company).
 */
export function canonicalizeUrl(url: string | null | undefined): string {
  if (!url) return "";
  try {
    const u = new URL(url);
    u.protocol = "https:";
    u.hostname = u.hostname.toLowerCase();
    u.hash = "";
    const keep = new URLSearchParams();
    u.searchParams.forEach((value, key) => {
      if (!TRACKING_PARAMS.has(key.toLowerCase())) {
        keep.append(key, value);
      }
    });
    u.search = keep.toString();
    let out = u.toString();
    if (out.endsWith("/")) out = out.slice(0, -1);
    return out;
  } catch {
    return "";
  }
}

export interface FingerprintInput {
  title: string;
  company: string;
  location?: string | null;
  source_url?: string | null;
  canonical_url?: string | null;
}

export function computeFingerprint(input: FingerprintInput): {
  fingerprint: string;
  canonical_url: string;
  normalized: { title: string; company: string; location: string };
} {
  const normalized = {
    title: normalizeTitle(input.title),
    company: normalizeCompany(input.company),
    location: normalizeLocation(input.location),
  };
  const canonical_url =
    input.canonical_url && input.canonical_url.length > 0
      ? input.canonical_url
      : canonicalizeUrl(input.source_url);

  const material = [
    normalized.title,
    normalized.company,
    normalized.location,
    canonical_url,
  ].join("|");

  const fingerprint = createHash("sha256")
    .update(material, "utf8")
    .digest("hex");

  return { fingerprint, canonical_url, normalized };
}
