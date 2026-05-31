/**
 * Deterministic relevance classifier for brand postings.
 *
 * Mirrors the user's target-role profile from Header.tsx
 * (Director, Ecommerce & Performance Marketing). This is intentionally
 * rule-based — easy to tune, no ML surprises.
 *
 * Output is 0–100 on the title + optional department/location hint.
 */

const POSITIVE_KEYWORDS: Array<{ pattern: RegExp; weight: number }> = [
  // Core ecommerce / digital
  { pattern: /\becommerce\b|\be-?commerce\b/i, weight: 35 },
  { pattern: /\bdtc\b|\bd2c\b|direct[- ]to[- ]consumer/i, weight: 25 },
  { pattern: /\bdigital\b/i, weight: 15 },
  { pattern: /\bweb\b|\bsite\b/i, weight: 10 },
  // Growth / acquisition
  { pattern: /\bgrowth\b/i, weight: 25 },
  { pattern: /\bperformance\s+marketing\b/i, weight: 30 },
  { pattern: /\bpaid\s+(media|social|search|acquisition)\b/i, weight: 22 },
  { pattern: /\bacquisition\b/i, weight: 18 },
  { pattern: /\bcro\b|conversion\s+rate\s+optim/i, weight: 18 },
  { pattern: /\bconversion\b/i, weight: 10 },
  // Retention / lifecycle
  { pattern: /\bretention\b/i, weight: 20 },
  { pattern: /\blifecycle\b/i, weight: 20 },
  { pattern: /\bcrm\b/i, weight: 18 },
  { pattern: /\bemail\s+marketing\b/i, weight: 15 },
  // Brand / shopper
  { pattern: /\bbrand\s+marketing\b/i, weight: 18 },
  { pattern: /\bshopper\s+marketing\b/i, weight: 15 },
  { pattern: /\bomni(channel)?\b|omni[- ]channel/i, weight: 15 },
  // Retail media / marketplace
  { pattern: /\bamazon\b/i, weight: 25 },
  { pattern: /\bmarketplace[s]?\b/i, weight: 20 },
  { pattern: /\bretail\s+media\b/i, weight: 22 },
  // Channel
  { pattern: /\bchannel\b/i, weight: 8 },
  // Seniority boost (user is Director-level)
  { pattern: /\bdirector\b/i, weight: 15 },
  { pattern: /\bvp\b|\bvice\s*president\b/i, weight: 15 },
  { pattern: /\bhead\s+of\b/i, weight: 15 },
  { pattern: /\bchief\b/i, weight: 12 },
  { pattern: /\bsenior\s+manager\b/i, weight: 5 },
];

const NEGATIVE_KEYWORDS: Array<{ pattern: RegExp; weight: number }> = [
  { pattern: /\bengineer(ing)?\b|\bsoftware\b|\bdata\s+scientist\b/i, weight: 45 },
  { pattern: /\bfinance\b|\baccount(ing|ant)\b|\bfp&a\b/i, weight: 45 },
  { pattern: /\blegal\b|\bcounsel\b|\battorney\b/i, weight: 50 },
  { pattern: /\bsupply\s+chain\b|\blogistics\b|\bwarehouse\b/i, weight: 40 },
  { pattern: /\br&d\b|\bresearch\s+and\s+development\b|\bfood\s+scientist\b/i, weight: 40 },
  { pattern: /\bmanufactur(ing|er)\b|\bproduction\b|\bplant\b/i, weight: 40 },
  { pattern: /\bquality\s+(assurance|control)\b|\bqa\b/i, weight: 35 },
  { pattern: /\bclinical\b|\bregulatory\b/i, weight: 35 },
  { pattern: /\boperations?\b(?!\s*marketing)/i, weight: 20 },
  { pattern: /\bhr\b|\bhuman\s+resources\b|\bpeople\s+(ops|partner)\b|\brecruit/i, weight: 35 },
  { pattern: /\b(cashier|barista|sales\s+associate|store\s+manager|merchandiser)\b/i, weight: 45 },
  // Sub-senior on a company-wide scan we don't want to over-weight
  { pattern: /\b(intern(ship)?|apprentice|coordinator|assistant|junior)\b/i, weight: 20 },
];

/** Returns 0–100. ≥50 is considered "relevant" by default. */
export function scoreRelevance(
  title: string,
  hint?: { department?: string | null; location?: string | null }
): number {
  const text = [title, hint?.department ?? "", hint?.location ?? ""]
    .join(" ")
    .trim();
  if (!text) return 0;

  let positive = 0;
  for (const { pattern, weight } of POSITIVE_KEYWORDS) {
    if (pattern.test(text)) positive += weight;
  }
  let negative = 0;
  for (const { pattern, weight } of NEGATIVE_KEYWORDS) {
    if (pattern.test(text)) negative += weight;
  }

  const raw = positive - negative;
  // Clamp and compress into 0–100 space. A raw of ~50+ is already very relevant.
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export const RELEVANCE_THRESHOLD = 50;

export function isRelevant(score: number): boolean {
  return score >= RELEVANCE_THRESHOLD;
}
