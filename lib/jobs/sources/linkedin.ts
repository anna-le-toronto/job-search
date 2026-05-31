import "server-only";
import type { IncomingJob } from "@/lib/jobs/types";

/**
 * LinkedIn ingest source.
 *
 * LinkedIn's public job-view pages (`linkedin.com/jobs/view/{id}`) are served
 * without login. They include:
 *   - og:title → "{Company} hiring {Title} in {Location} | LinkedIn" (very stable)
 *   - og:description → truncated JD preview
 *   - h1.top-card-layout__title → full title
 *   - a.topcard__org-name-link → company
 *   - div.show-more-less-html__markup → full description
 *   - span.posted-time-ago__text → relative posted time
 *
 * LinkedIn removed JSON-LD from the signed-out view sometime in 2024. We try
 * JSON-LD first (cheap, robust when present) and fall back to parsing the
 * semantic HTML classes.
 *
 * No login, no session cookies, no bot-detection bypass.
 */

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

export async function fetchLinkedInJob(
  url: string
): Promise<IncomingJob | null> {
  const canonical = canonicalLinkedInUrl(url);
  if (!canonical) throw new Error(`Not a LinkedIn job URL: ${url}`);

  const res = await fetch(canonical, {
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9",
      "Accept-Language": "en-US,en;q=0.9",
    },
    redirect: "follow",
  });
  if (!res.ok) {
    throw new Error(`LinkedIn returned ${res.status} for ${canonical}`);
  }
  const html = await res.text();

  // Fast path: JSON-LD if LinkedIn ever restores it for this page
  const ld = extractJobPostingLd(html);
  const job = ld ? mapJsonLdToJob(ld, canonical) : extractFromHtml(html, canonical);

  // Sanity check: the "job expired, here are similar jobs" redirect serves
  // a search-result page whose og:title looks like "14,000+ Senior Financial
  // Consultant jobs in United States". Detect and reject.
  validateOrThrow(job, canonical);
  return job;
}

function validateOrThrow(job: IncomingJob, url: string): void {
  const desc =
    typeof job.raw_payload?.description === "string"
      ? (job.raw_payload.description as string)
      : "";
  const titleLooksLikeListing =
    /^\d[\d,]*\+?\s+.+?\s+jobs\b/i.test(job.title) ||
    /^\d[\d,]*\+?\s+Director/i.test(job.title);
  if (
    job.company === "Unknown company" ||
    job.title === "Unknown title" ||
    titleLooksLikeListing ||
    desc.length < 100
  ) {
    throw new Error(
      `Posting looks expired or unavailable at ${url} (title=${JSON.stringify(job.title.slice(0, 60))}, company=${JSON.stringify(job.company)}, desc_len=${desc.length})`
    );
  }
}

// ---------- URL handling ----------

export function canonicalLinkedInUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (!/(^|\.)linkedin\.com$/.test(u.hostname)) return null;
    const m = u.pathname.match(/\/jobs\/view\/(?:[^/]+-)?(\d{6,})/);
    if (!m) return null;
    // No trailing slash — matches canonicalizeUrl's output so fingerprints
    // line up whether the job is first seen via this path or a bare
    // source_url on a later refresh.
    return `https://www.linkedin.com/jobs/view/${m[1]}`;
  } catch {
    return null;
  }
}

function extractLinkedInJobId(url: string): string | null {
  return url.match(/\/jobs\/view\/(?:[^/]+-)?(\d{6,})/)?.[1] ?? null;
}

// ---------- JSON-LD path ----------

interface LinkedInJobLd {
  "@type"?: string;
  title?: string;
  hiringOrganization?: { name?: string; sameAs?: string };
  jobLocation?: {
    address?: {
      addressLocality?: string;
      addressRegion?: string;
      addressCountry?: string;
    };
  }[] | {
    address?: {
      addressLocality?: string;
      addressRegion?: string;
      addressCountry?: string;
    };
  };
  description?: string;
  datePosted?: string;
  employmentType?: string;
  baseSalary?: {
    currency?: string;
    value?: {
      minValue?: number | string;
      maxValue?: number | string;
      value?: number | string;
      unitText?: string;
    };
  };
  directApply?: boolean;
}

function extractJobPostingLd(html: string): LinkedInJobLd | null {
  const re =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1]);
      const candidates: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
      const graph = (parsed as { "@graph"?: unknown[] })?.["@graph"];
      if (Array.isArray(graph)) candidates.push(...graph);
      for (const c of candidates) {
        if (
          c &&
          typeof c === "object" &&
          (c as { "@type"?: string })["@type"] === "JobPosting"
        ) {
          return c as LinkedInJobLd;
        }
      }
    } catch {
      // skip
    }
  }
  return null;
}

function mapJsonLdToJob(ld: LinkedInJobLd, url: string): IncomingJob {
  const loc = Array.isArray(ld.jobLocation) ? ld.jobLocation[0] : ld.jobLocation;
  const a = loc?.address;
  const locationParts = [
    a?.addressLocality,
    a?.addressRegion,
    a?.addressCountry,
  ].filter((x): x is string => !!x);

  let salary: string | null = null;
  const v = ld.baseSalary?.value;
  if (v?.minValue != null && v.maxValue != null) {
    const unit = v.unitText ? ` per ${v.unitText.toLowerCase()}` : "";
    salary =
      `${ld.baseSalary?.currency ?? ""} ${Number(v.minValue).toLocaleString()}–${Number(v.maxValue).toLocaleString()}${unit}`.trim();
  }

  return {
    source: "linkedin",
    source_url: url,
    canonical_url: url,
    external_job_id: extractLinkedInJobId(url),
    title: (ld.title ?? "Unknown title").trim(),
    company: (ld.hiringOrganization?.name ?? "Unknown company").trim(),
    location: locationParts.join(", ") || null,
    salary_text: salary,
    posted_at: ld.datePosted ?? null,
    raw_payload: {
      description: stripHtml(ld.description ?? ""),
      employment_type: ld.employmentType ?? null,
      _source_note: "LinkedIn JSON-LD",
      _cached_at: new Date().toISOString(),
    },
  };
}

// ---------- HTML fallback path ----------

function extractFromHtml(html: string, url: string): IncomingJob {
  const og = parseOgTitle(extractMeta(html, "og:title"));
  const h1 = firstMatch(
    html,
    /<h1[^>]*class="[^"]*top-card-layout__title[^"]*"[^>]*>([\s\S]*?)<\/h1>/
  );
  const company = firstMatch(
    html,
    /<a[^>]*class="[^"]*topcard__org-name-link[^"]*"[^>]*>([\s\S]*?)<\/a>/
  );
  const description = firstMatch(
    html,
    /<div[^>]*class="[^"]*show-more-less-html__markup[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/
  );
  // <time datetime="2026-04-15"> style
  const postedAt =
    firstMatch(html, /<time[^>]+datetime="([^"]+)"/) ??
    parseRelativeDate(
      firstMatch(
        html,
        /<span[^>]*class="[^"]*posted-time-ago__text[^"]*"[^>]*>([\s\S]*?)<\/span>/
      )
    );

  const title = cleanText(h1) || og.title || "Unknown title";
  const comp = cleanText(company) || og.company || "Unknown company";
  const loc = og.location;

  return {
    source: "linkedin",
    source_url: url,
    canonical_url: url,
    external_job_id: extractLinkedInJobId(url),
    title,
    company: comp,
    location: loc,
    salary_text: null, // rarely surfaced in signed-out view
    posted_at: postedAt,
    raw_payload: {
      description: stripHtml(description ?? ""),
      _source_note: "LinkedIn public-page HTML extract",
      _cached_at: new Date().toISOString(),
    },
  };
}

// ---------- utilities ----------

function firstMatch(html: string, re: RegExp): string | null {
  const m = html.match(re);
  return m?.[1] ?? null;
}

function extractMeta(html: string, property: string): string | null {
  const esc = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // tolerate both <meta property=""> and <meta name="">
  const reProp = new RegExp(
    `<meta[^>]*(?:property|name)=["']${esc}["'][^>]*content=["']([^"']+)["']`,
    "i"
  );
  const reContentFirst = new RegExp(
    `<meta[^>]*content=["']([^"']+)["'][^>]*(?:property|name)=["']${esc}["']`,
    "i"
  );
  return firstMatch(html, reProp) ?? firstMatch(html, reContentFirst);
}

interface OgParts {
  company: string | null;
  title: string | null;
  location: string | null;
}

function parseOgTitle(s: string | null): OgParts {
  if (!s) return { company: null, title: null, location: null };
  // Strip trailing " | LinkedIn"
  const clean = s.replace(/\s*\|\s*LinkedIn\s*$/i, "").trim();
  // Try: "Company hiring Title in Location"
  const m = clean.match(/^(.+?)\s+hiring\s+(.+?)\s+in\s+(.+)$/i);
  if (m) return { company: m[1].trim(), title: m[2].trim(), location: m[3].trim() };
  return { company: null, title: clean, location: null };
}

function cleanText(s: string | null | undefined): string | null {
  if (!s) return null;
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim() || null;
}

function stripHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
    .replace(/<\/li>\s*<li[^>]*>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<\/?[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Parse LinkedIn's relative date strings ("2 days ago", "3 hours ago").
 * Returns ISO date string (UTC, day-resolution). Returns null for unknown
 * formats.
 */
function parseRelativeDate(s: string | null): string | null {
  if (!s) return null;
  const t = cleanText(s)?.toLowerCase() ?? "";
  const m = t.match(/(\d+)\s*(minute|hour|day|week|month)s?\s+ago/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  const unit = m[2];
  const ms =
    unit === "minute"
      ? n * 60_000
      : unit === "hour"
        ? n * 3_600_000
        : unit === "day"
          ? n * 86_400_000
          : unit === "week"
            ? n * 7 * 86_400_000
            : unit === "month"
              ? n * 30 * 86_400_000
              : 0;
  return new Date(Date.now() - ms).toISOString();
}
