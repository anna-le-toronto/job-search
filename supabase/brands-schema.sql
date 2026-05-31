-- ============================================================
-- Market Intelligence — brand-level tracking
-- ------------------------------------------------------------
-- Additive migration. Safe to re-run. Run after schema.sql.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- brands: one row per tracked CPG brand. Seeded from
-- lib/brands/seed.ts via POST /api/brands/seed.
-- ------------------------------------------------------------
create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,          -- stable identifier (e.g. "olipop")
  name text not null,
  category text,
  careers_url text,
  ats_provider text,                  -- 'greenhouse' | 'lever' | 'ashby' | 'workday' | 'generic' | null
  ats_token text,                     -- e.g. greenhouse board token, lever company slug
  watchlist boolean not null default false,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists brands_active_idx on public.brands (active) where active;
create index if not exists brands_watchlist_idx on public.brands (watchlist) where watchlist;

-- ------------------------------------------------------------
-- brand_snapshots: append-only history. One row per scan attempt
-- per brand. Deltas are computed against the previous snapshot.
-- ------------------------------------------------------------
create table if not exists public.brand_snapshots (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  scanned_at timestamptz not null default now(),
  scan_status text not null default 'ok',
    -- 'ok' | 'failed' | 'ats_unsupported' | 'manual_source_needed'
  scan_error text,
  total_postings int not null default 0,
  relevant_postings int not null default 0,
  hiring_momentum numeric(4,1),
  relevance_score numeric(4,1),
  freshness_score numeric(4,1),
  -- Postings captured at scan time. Kept as JSONB so the schema can evolve
  -- without migration; expected shape: { relevant: Posting[], other: Posting[] }.
  postings jsonb
);

create index if not exists brand_snapshots_brand_scanned_idx
  on public.brand_snapshots (brand_id, scanned_at desc);

-- ------------------------------------------------------------
-- Convenience view: latest snapshot per brand, joined with brand row
-- plus deltas vs the previous snapshot.
-- ------------------------------------------------------------
create or replace view public.brands_dashboard as
with latest as (
  select distinct on (brand_id)
    id, brand_id, scanned_at, scan_status, scan_error,
    total_postings, relevant_postings,
    hiring_momentum, relevance_score, freshness_score, postings
  from public.brand_snapshots
  order by brand_id, scanned_at desc
),
previous as (
  select distinct on (brand_id)
    brand_id, scanned_at as prev_scanned_at,
    total_postings as prev_total, relevant_postings as prev_relevant,
    hiring_momentum as prev_momentum
  from public.brand_snapshots s1
  where scanned_at < (
    select max(scanned_at) from public.brand_snapshots s2
    where s2.brand_id = s1.brand_id
  )
  order by brand_id, scanned_at desc
)
select
  b.id as brand_id,
  b.slug,
  b.name,
  b.category,
  b.careers_url,
  b.ats_provider,
  b.ats_token,
  b.watchlist,
  b.notes,
  b.active,
  l.scanned_at as last_scanned_at,
  l.scan_status,
  l.scan_error,
  coalesce(l.total_postings, 0) as total_postings,
  coalesce(l.relevant_postings, 0) as relevant_postings,
  l.hiring_momentum,
  l.relevance_score,
  l.freshness_score,
  l.postings,
  p.prev_scanned_at,
  coalesce(p.prev_total, 0) as prev_total_postings,
  coalesce(p.prev_relevant, 0) as prev_relevant_postings,
  coalesce(l.total_postings, 0) - coalesce(p.prev_total, 0) as delta_total,
  coalesce(l.relevant_postings, 0) - coalesce(p.prev_relevant, 0) as delta_relevant
from public.brands b
left join latest l on l.brand_id = b.id
left join previous p on p.brand_id = b.id;

-- ------------------------------------------------------------
-- RLS: same pattern as jobs — service role only.
-- ------------------------------------------------------------
alter table public.brands enable row level security;
alter table public.brand_snapshots enable row level security;

revoke all on public.brands_dashboard from anon;
