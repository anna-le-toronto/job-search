/**
 * Source display helpers. Centralizes human-readable labels so components
 * don't drift (some cards used to display "linkedin" lowercase).
 */

/** Returns a Google search URL for the company name — reliable fallback when
 *  no direct website URL is stored in the DB. */
export function companySearchUrl(company: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(company)}`;
}

const SOURCE_LABELS: Record<string, string> = {
  indeed: "Indeed",
  linkedin: "LinkedIn",
  adzuna: "Adzuna",
  google_jobs: "Google Jobs",
  greenhouse: "Greenhouse",
};

export function sourceLabel(source: string | null | undefined): string {
  if (!source) return "Source";
  return SOURCE_LABELS[source] ?? capitalize(source);
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
