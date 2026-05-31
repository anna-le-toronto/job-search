# Setup Guide — Job Search App

A personal job search dashboard: ingest scored roles from Indeed/LinkedIn, track your pipeline, get AI advisor analysis, and receive weekly digest emails.

---

## Step 1 — Fill in your profile (most important step)

Edit **`lib/user-profile.ts`**. This is the only file you need to change to make the app yours. It controls:
- Your name and current role (used in all AI advisor prompts)
- Your job search criteria (salary range, target roles)
- Your email address for weekly alerts
- A brief background summary the AI uses when drafting positioning language

The file has detailed comments explaining each field.

---

## Step 2 — Set up Supabase

1. Create a free project at [supabase.com](https://supabase.com)
2. Run the migration to create the jobs schema:
   ```bash
   npx supabase db push
   ```
   Or paste `supabase/migrations/*.sql` into the Supabase SQL editor manually.
3. Copy your project URL and service role key from **Settings → API**

---

## Step 3 — Configure environment variables

Copy the example file and fill in your values:
```bash
cp .env.local.example .env.local
```

Minimum required vars:
```
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
REFRESH_API_SECRET=          # any long random string — used as Bearer token
ANTHROPIC_API_KEY=           # for AI advisor features
RECIPIENT_EMAIL=             # where weekly alerts go
GMAIL_APP_PASSWORD=          # Gmail app password for sending email alerts
```

---

## Step 4 — Deploy to Vercel

1. Push this repo to GitHub
2. Create a new Vercel project pointed at your repo
3. Add all the env vars from `.env.local` to your Vercel project (Settings → Environment Variables)
4. Deploy

Your app will be live at `your-project.vercel.app`.

---

## Step 5 — Run your first job search

Open a Claude Code session in this repo. The weekly job search scoring logic lives in **`CLAUDE.md`** — rewrite it with your own:
- Candidate profile (your background, what you're targeting)
- Hard filters (salary floor, location, level, industry)
- Scoring rubric (what dimensions matter to you)

Then in a Claude Code session, tell it to run the weekly refresh. It will search Indeed/LinkedIn, score roles against your rubric, and POST them to `/api/refresh`.

---

## Architecture overview

```
Claude Code session          →  /api/refresh (POST scored jobs)
                             →  /api/refresh/linkedin (POST raw URLs for server-side JD fetch)

Supabase (jobs_dashboard)    ←  stores all jobs with scores, pipeline status, history

Next.js app (Vercel)         →  dashboard UI, pipeline tracker, advisor panel
                             →  /api/triggers/evaluate (weekly email digest)
                             →  /api/advisors/* (AI analysis: comp, narrative, performance)
```

---

## Customizing the scoring rubric

All scoring is done by Claude in your Claude Code session — not in the app code. The rubric lives in `CLAUDE.md` (job-search workspace directory). Rewrite the scoring dimensions, hard filters, and tier thresholds to match what you care about.

The app is rubric-agnostic: it stores and displays whatever `blended_score`, `decision`, and `rationale` you POST to `/api/refresh`.
