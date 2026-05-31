# job-search-app

Production rebuild of the HTML prototype at `~/Desktop/claude/job-search/`.
Next.js App Router · TypeScript · Tailwind · Supabase · Vercel-ready.

**Live:** https://job-search-app-michael-fans-projects.vercel.app

---

## What this is

A dashboard for a weekly Saturday job-search refresh:

- **Jobs are stored in Supabase**, not a static file. History survives across devices.
- **Two ingest sources** — Indeed (via MCP, `POST /api/refresh`) and LinkedIn (via public-page fetching, `POST /api/refresh/linkedin`). Both feed into the same schema, scoring, history, and archive.
- **Dedupe is built in.** The same posting can appear in 10 weekly refreshes across both sources and it still only creates one row per unique title+company+location+url; subsequent appearances just bump `last_seen_at`.
- **Dual scoring persists** (role fit + company score + blended) in an append-only `job_scores` table so you can see score drift across weeks.
- **Pipeline status** (Not Applied → Applied → … → Passed) is server-persisted via server actions.
- **Mobile-first** — scored cards stack, the pipeline tracker and history table both collapse to cards on narrow screens.

The prototype at `~/Desktop/claude/job-search/shortlist.html` is untouched — keep it as the reference while this app comes up.

---

## File structure

```
indeed-search-app/
├── app/
│   ├── actions.ts                  # server actions (status updates)
│   ├── api/refresh/route.ts        # POST endpoint — accepts parsed jobs
│   ├── globals.css                 # design tokens (HSL)
│   ├── layout.tsx
│   └── page.tsx                    # dashboard (server component)
├── components/
│   ├── ui/
│   │   ├── Badge.tsx               # DecisionBadge, Chip, tone helpers
│   │   ├── Details.tsx             # CollapsibleRow (Company Intel / HM)
│   │   ├── Score.tsx               # ScoreValue, ScoreBlock
│   │   └── cn.ts
│   ├── CompanyIntel.tsx
│   ├── FilterBar.tsx               (client — history filter tabs)
│   ├── Header.tsx
│   ├── HiringManager.tsx
│   ├── HistoryTable.tsx
│   ├── NearMissCard.tsx
│   ├── PipelineTracker.tsx
│   ├── RejectedList.tsx
│   ├── ScoredJobCard.tsx
│   ├── StatusDropdown.tsx          (client — triggers server action)
│   ├── SummaryStats.tsx
│   └── TodaysActions.tsx
├── lib/
│   ├── jobs/
│   │   ├── fingerprint.ts          # normalization + SHA-256
│   │   ├── ingest.ts               # upsert pipeline + refresh_runs logging
│   │   ├── queries.ts              # dashboard reads
│   │   └── types.ts                # IncomingJob, IngestResult
│   └── supabase/
│       ├── server.ts               # service-role client
│       └── types.ts                # DB row types
├── supabase/
│   └── schema.sql                  # full schema + RLS + views + indexes
├── .env.local.example
├── .gitignore
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── README.md
├── tailwind.config.ts
└── tsconfig.json
```

---

## Dedup logic (TL;DR)

For every incoming job we compute a **fingerprint** — SHA-256 over the pipe-joined string:

```
normalized(title) | normalized(company) | normalized(location) | canonicalized(url)
```

Normalization:
- lowercase, trim, collapse whitespace
- drop punctuation noise
- **company**: strip trailing legal suffixes (`inc`, `ltd`, `llc`, `corp`, `gmbh`, etc.)
- **title**: expand common abbreviations (`sr.` → `senior`, `mgr` → `manager`, `e-commerce` → `ecommerce`, `d2c` → `dtc`)
- **location**: collapse any `remote` / `wfh` / `anywhere` variant to a single `remote` token; different cities stay distinct
- **URL canonicalization**: force `https`, lowercase host, strip tracking params (`utm_*`, `fbclid`, `gclid`, `ref`, `source`, Indeed's `vjs`/`mo`/`from`, etc.), drop the fragment, strip trailing slash

On ingest (`lib/jobs/ingest.ts`):

- If fingerprint matches an existing row → **update** (`last_seen_at = now`; overwrite `salary_text`, `posted_at`, `title`, `location` only if the new value is non-empty and actually differs). Classified `updated` if any meaningful field changed, otherwise `duplicate`.
- If fingerprint is unseen → **insert** with `first_seen_at = now`. Classified `new`.
- Every run writes a row to `refresh_runs` with counts of `new`, `updated`, `duplicate`. `started_at` + `completed_at` bracket the job so you can compare latency week-over-week.

**Why include the URL?** Indeed reuses job IDs across reposts, so the canonical URL is the strongest dedup signal. But we don't *require* it — a posting with no URL still dedupes off title+company+location.

**Why not merge harder?** We deliberately keep different locations distinct (e.g. "Toronto" vs "Remote") because the same title at the same company in two geos is often two different reqs with different hiring managers. Safer to over-create than to over-merge.

---

## Local setup

### 1. Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. In the dashboard, go to **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and run it. The schema is idempotent — safe to re-run.
3. Go to **Settings → API** and grab:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (keep this secret; server-only)

### 2. Env file

```bash
cp .env.local.example .env.local
```

Fill in:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...
REFRESH_API_SECRET=some-long-random-string
```

Generate the refresh secret with e.g. `openssl rand -hex 32`.

### 3. Install & run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You'll see the empty state until your first refresh.

### 4. Seed with the first refresh

From Claude Code (or any client), POST parsed jobs to `/api/refresh`:

```bash
curl -X POST http://localhost:3000/api/refresh \
  -H "Authorization: Bearer $REFRESH_API_SECRET" \
  -H "Content-Type: application/json" \
  -d @jobs.json
```

Where `jobs.json` has the shape:

```json
{
  "source": "indeed",
  "jobs": [
    {
      "external_job_id": "5-cmh1-...",
      "source_url": "https://to.indeed.com/aa249dwpykmq",
      "title": "Director of Growth",
      "company": "CSC Generation",
      "location": "Remote US & Canada",
      "salary_text": "$151K–$178K USD",
      "posted_at": "2026-04-18T00:00:00Z",
      "score": {
        "role_fit_score": 8.3,
        "company_score": 5.6,
        "blended_score": 7.0,
        "decision": "apply_week",
        "effort_level": "low",
        "roi_level": "medium",
        "rationale": {
          "why_fits": ["..."],
          "company_intel": {
            "industry": "Omnichannel retail holding co",
            "scale": "501–1,000 employees · $1B+ revenue",
            "leadership": "Founder/CEO Justin Yoshimura",
            "tagline": "⚠ $1B holdco — Indeed shows 31% CEO approval, POOR interview signals",
            "flags": [
              { "tone": "red", "text": "CEO approval 31% on Indeed" }
            ]
          },
          "hiring_manager": {
            "reports_to": "Chief Growth Officer",
            "ceo_name": "Justin Yoshimura",
            "linkedin_search_url": "https://www.linkedin.com/search/results/people/?keywords=%22Chief+Growth+Officer%22+%22CSC+Generation%22",
            "dd_checklist": ["Check CGO tenure", "..."]
          },
          "credibility": { "tone": "good", "note": "Clean posting, named CGO." }
        }
      }
    }
  ]
}
```

Response:

```json
{
  "run_id": "…",
  "new": 3,
  "updated": 0,
  "duplicates": 0,
  "total": 3,
  "jobs": [
    { "fingerprint": "…", "job_id": "…", "status": "new" }
  ]
}
```

---

## Deploying to Vercel

1. Push this repo to GitHub.
2. In Vercel, **Import Project** → pick the repo.
3. In **Environment Variables**, set:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `REFRESH_API_SECRET`
4. Deploy.
5. **Recommended:** enable **Vercel Password Protection** (Project Settings → Deployment Protection) until you add Supabase Auth. The MVP has no app-level auth — the service role key is server-only, but the dashboard itself is publicly reachable at the Vercel URL.

### Scheduling the Saturday refresh

Two options:

**Option A — Vercel Cron (recommended).** Add to `vercel.json`:

```json
{
  "crons": [
    { "path": "/api/refresh/run", "schedule": "0 14 * * 6" }
  ]
}
```

That fires Saturdays at 14:00 UTC (≈ 10am ET). You'll need to build `/api/refresh/run` as a self-contained ingestor (pulls jobs, scores them, posts to `/api/refresh`). That's intentionally **not** shipped in this MVP — the scoring step is currently a Claude Code workflow.

**Option B — Manual Saturday run from Claude Code.** The dashboard's `Run Weekly Refresh` prompt in the prototype already produces the input Claude Code needs. Run it every Saturday; Claude Code POSTs to `/api/refresh` and your dashboard updates.

---

## Architecture notes

- **All DB writes/reads go through the server.** The browser never holds the Supabase anon key. Server actions update pipeline status; a server component fetches the dashboard data; the refresh API ingests.
- **RLS is on, policies are absent.** Only the service role can read/write. When you add Supabase Auth, add policies in `supabase/schema.sql`.
- **Scores are append-only** (`job_scores` + `job_scores_latest` view). If you want to see how CSC Generation's company score moved from 5.6 → 6.4 after an interview, it's all there.
- **No client-side Supabase SDK.** Keeps the bundle small and removes a class of auth/RLS bugs.
- **Dates in localStorage are gone.** History, pipeline status, and first-seen dates all live in Postgres and survive a browser wipe or device change.

---

## Assumptions (call out before shipping publicly)

1. **Single user.** No auth. Anyone who can reach the URL can see the dashboard. Mitigations: Vercel Password Protection or add Supabase Auth (a future pass).
2. **Shared-secret ingest.** `/api/refresh` is gated on a bearer token from `REFRESH_API_SECRET`. This is fine for a single caller (Claude Code) but isn't an auth system — don't share the secret.
3. **Scoring happens upstream.** This app does not currently *compute* role fit / company scores — it ingests them. The Claude Code CLAUDE.md in the prototype folder holds the scoring rubric. A future pass could move that rubric server-side.
4. **No Indeed scraper.** `/api/refresh` accepts parsed JSON. Plug in a scraper later if you want full automation; leaving it out keeps the surface small and avoids Indeed ToS questions.
5. **Dedup is conservative.** Two postings at the same company with the same title but different locations create two rows. If you want to merge them, raise the dedup fidelity in `fingerprint.ts` — but expect false merges on multi-geo reqs.
6. **Timezone for "Next refresh".** Computed as the next Saturday after the most recent `refresh_runs.started_at` in the user's local time. Good enough for a weekly cadence; don't ship a minute-accurate scheduler off this.

---

## Extending

- **Auth:** Drop Supabase Auth in. Replace `getSupabaseServer()` with a per-request server client using the user's cookie. Add policies to `schema.sql` keyed to `auth.uid()`.
- **Indeed scraper:** Create `lib/jobs/sources/indeed.ts` that returns `IncomingJob[]`. Wire it into a new `/api/refresh/run` route that calls the scraper, scores via Anthropic, then calls `ingestJobs()`. Hook up Vercel Cron.
- **Score drift UI:** Add a sparkline per job reading from `job_scores` (there's a full history there already).
- **LinkedIn MCP integration:** When available, replace the static LinkedIn-search URL with a real hiring-manager lookup.

---

## License

Personal / single-user project. No license file — treat as private.
