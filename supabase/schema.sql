-- MMP Board schema
-- Run this once in the Supabase SQL editor (or with `supabase db push`).
-- All access goes through the server using the service role key, so RLS is
-- enabled with no policies: the anon key can read or write nothing.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.sites (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  domain      text,                                   -- e.g. "myapp.com", used to check the Origin header
  site_key    text not null unique default ('mmp_' || encode(gen_random_bytes(12), 'hex')),
  color       smallint not null default 1,            -- chart color slot (1-8)
  created_at  timestamptz not null default now()
);

create table if not exists public.events (
  id             bigint generated always as identity primary key,
  site_id        uuid not null references public.sites(id) on delete cascade,
  site_key       text not null,                       -- the key the event was sent with
  type           text not null check (type in ('pageview', 'click', 'custom')),
  name           text,                                -- custom event name or click label
  path           text not null default '/',
  referrer       text,
  referrer_host  text,                                -- normalized host or utm_source; null = direct, '(internal)' = same site
  visitor_id     text,                                -- anonymous id (random per browser, or a daily hash)
  metadata       jsonb,
  created_at     timestamptz not null default now()
);

create index if not exists events_site_time_idx on public.events (site_id, created_at desc);
create index if not exists events_time_idx on public.events (created_at desc);

create table if not exists public.revenue (
  id          uuid primary key default gen_random_uuid(),
  site_id     uuid not null references public.sites(id) on delete cascade,
  amount      numeric(12, 2) not null check (amount >= 0),
  currency    text not null default 'USD',
  type        text not null check (type in ('subscription', 'one_time')),
  plan_name   text,
  date        date not null default current_date,
  created_at  timestamptz not null default now()
);

create index if not exists revenue_site_date_idx on public.revenue (site_id, date desc);

alter table public.sites   enable row level security;
alter table public.events  enable row level security;
alter table public.revenue enable row level security;

-- ---------------------------------------------------------------------------
-- Aggregation functions (called via supabase.rpc)
-- ---------------------------------------------------------------------------

-- Daily traffic per site. Days are bucketed in the given IANA time zone.
create or replace function public.mmp_traffic_daily(
  p_from timestamptz,
  p_to timestamptz,
  p_site_id uuid default null,
  p_tz text default 'UTC'
)
returns table (site_id uuid, day date, pageviews bigint, visitors bigint, clicks bigint, custom_events bigint)
language sql stable as $$
  select
    e.site_id,
    (e.created_at at time zone p_tz)::date as day,
    count(*) filter (where e.type = 'pageview'),
    count(distinct e.visitor_id) filter (where e.type = 'pageview'),
    count(*) filter (where e.type = 'click'),
    count(*) filter (where e.type = 'custom')
  from public.events e
  where e.created_at >= p_from and e.created_at < p_to
    and (p_site_id is null or e.site_id = p_site_id)
  group by 1, 2
  order by 2;
$$;

-- Totals per site for a period (unique visitors are distinct over the whole period).
create or replace function public.mmp_traffic_totals(
  p_from timestamptz,
  p_to timestamptz,
  p_site_id uuid default null
)
returns table (site_id uuid, pageviews bigint, visitors bigint, clicks bigint, custom_events bigint)
language sql stable as $$
  select
    e.site_id,
    count(*) filter (where e.type = 'pageview'),
    count(distinct e.visitor_id) filter (where e.type = 'pageview'),
    count(*) filter (where e.type = 'click'),
    count(*) filter (where e.type = 'custom')
  from public.events e
  where e.created_at >= p_from and e.created_at < p_to
    and (p_site_id is null or e.site_id = p_site_id)
  group by 1;
$$;

-- Distinct visitors across all sites (a visitor on two apps counts once per app).
create or replace function public.mmp_unique_visitors(
  p_from timestamptz,
  p_to timestamptz
)
returns bigint
language sql stable as $$
  select count(distinct (e.site_id::text || ':' || coalesce(e.visitor_id, '')))
  from public.events e
  where e.type = 'pageview' and e.created_at >= p_from and e.created_at < p_to;
$$;

create or replace function public.mmp_top_pages(
  p_site_id uuid,
  p_from timestamptz,
  p_to timestamptz,
  p_limit int default 10
)
returns table (path text, pageviews bigint, visitors bigint)
language sql stable as $$
  select e.path, count(*), count(distinct e.visitor_id)
  from public.events e
  where e.site_id = p_site_id and e.type = 'pageview'
    and e.created_at >= p_from and e.created_at < p_to
  group by 1
  order by 2 desc
  limit p_limit;
$$;

create or replace function public.mmp_top_referrers(
  p_site_id uuid,
  p_from timestamptz,
  p_to timestamptz,
  p_limit int default 10
)
returns table (source text, pageviews bigint, visitors bigint)
language sql stable as $$
  select coalesce(e.referrer_host, 'Direct'), count(*), count(distinct e.visitor_id)
  from public.events e
  where e.site_id = p_site_id and e.type = 'pageview'
    and e.created_at >= p_from and e.created_at < p_to
    and e.referrer_host is distinct from '(internal)'
  group by 1
  order by 2 desc
  limit p_limit;
$$;

create or replace function public.mmp_top_events(
  p_site_id uuid,
  p_from timestamptz,
  p_to timestamptz,
  p_limit int default 10
)
returns table (type text, name text, total bigint)
language sql stable as $$
  select e.type, coalesce(e.name, '(unnamed)'), count(*)
  from public.events e
  where e.site_id = p_site_id and e.type in ('click', 'custom')
    and e.created_at >= p_from and e.created_at < p_to
  group by 1, 2
  order by 3 desc
  limit p_limit;
$$;

-- Let the Supabase API pick up new tables and functions right away.
notify pgrst, 'reload schema';
