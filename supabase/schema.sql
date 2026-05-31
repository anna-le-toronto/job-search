-- ============================================================
-- Michael Fan Indeed Search App — Supabase schema
-- ------------------------------------------------------------
-- Run this once against a fresh Supabase project:
--   Dashboard → SQL Editor → paste → Run
-- Re-runnable: DROPs are gated on IF EXISTS.
-- ============================================================

-- Enable pgcrypto for gen_random_uuid()
create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- Tables
-- ------------------------------------------------------------

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  external_job_id text,
  source text not null default 'indeed',
  source_url text,
  canonical_url text,
  title text not null,
  company text not null,
  location text,
  salary_text text,
  posted_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  fingerprint text not null unique,
  raw_payload jsonb,
  is_active boolean not null default true
);

create index if not exists jobs_last_seen_idx on public.jobs (last_seen_at desc);
create index if not exists jobs_company_idx on public.jobs (company);
create index if not exists jobs_is_active_idx on public.jobs (is_active) where is_active;

-- ------------------------------------------------------------
-- Scores: append-only history so we can see score drift across weeks.
-- The "current" score for a job is the most recent row by created_at.
-- ------------------------------------------------------------

create table if not exists public.job_scores (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  role_fit_score numeric(3,1),
  company_score numeric(3,1),
  blended_score numeric(3,1),
  decision text,                 -- 'apply_now' | 'apply_week' | 'low_effort_rep' | 'verify_first' | 'skip'
  effort_level text,             -- 'low' | 'medium' | 'high'
  roi_level text,                -- 'low' | 'medium' | 'high'
  rationale jsonb,               -- structured per-dimension notes + why-it-fits bullets
  created_at timestamptz not null default now()
);

create index if not exists job_scores_job_id_created_idx on public.job_scores (job_id, created_at desc);

-- Convenience view: one row per job with the latest score.
create or replace view public.job_scores_latest as
select distinct on (job_id)
  id,
  job_id,
  role_fit_score,
  company_score,
  blended_score,
  decision,
  effort_level,
  roi_level,
  rationale,
  created_at
from public.job_scores
order by job_id, created_at desc;

-- ------------------------------------------------------------
-- Pipeline status: one row per job, tracks user's progress.
-- ------------------------------------------------------------

create table if not exists public.pipeline_status (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.jobs(id) on delete cascade,
  status text not null default 'not_applied',
      -- 'not_applied' | 'applied' | 'screening' | 'interviewing' | 'offer' | 'rejected' | 'passed'
  notes text,
  updated_at timestamptz not null default now()
);

create index if not exists pipeline_status_status_idx on public.pipeline_status (status);

-- ------------------------------------------------------------
-- Refresh run log: one row per ingest batch.
-- ------------------------------------------------------------

create table if not exists public.refresh_runs (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'indeed',
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  status text not null default 'running',   -- 'running' | 'succeeded' | 'failed'
  new_jobs_count int not null default 0,
  updated_jobs_count int not null default 0,
  duplicate_jobs_count int not null default 0,
  error_message text
);

create index if not exists refresh_runs_started_idx on public.refresh_runs (started_at desc);

-- ------------------------------------------------------------
-- Convenience view for the dashboard: joins latest score + pipeline status.
-- ------------------------------------------------------------

create or replace view public.jobs_dashboard as
select
  j.*,
  s.role_fit_score,
  s.company_score,
  s.blended_score,
  s.decision,
  s.effort_level,
  s.roi_level,
  s.rationale,
  s.created_at as scored_at,
  coalesce(p.status, 'not_applied') as pipeline_status,
  p.notes as pipeline_notes,
  p.updated_at as pipeline_updated_at
from public.jobs j
left join public.job_scores_latest s on s.job_id = j.id
left join public.pipeline_status p on p.job_id = j.id
where j.is_active = true;

-- ------------------------------------------------------------
-- RLS: single-user MVP.
-- All writes go through the server with the service role key (bypasses RLS).
-- Reads also go through the server; we keep RLS ON with no public policies
-- so the anon key cannot read data even if it leaks.
-- If/when you add Supabase Auth, add policies here keyed to auth.uid().
-- ------------------------------------------------------------

alter table public.jobs enable row level security;
alter table public.job_scores enable row level security;
alter table public.pipeline_status enable row level security;
alter table public.refresh_runs enable row level security;

-- Intentionally no policies: only the service role can read/write.
-- Revoke anon access to the view too (views inherit underlying table perms,
-- but being explicit is clearer):
revoke all on public.jobs_dashboard from anon;
revoke all on public.job_scores_latest from anon;
