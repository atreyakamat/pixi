-- Pixi landing-site counters. Lives in its own schema inside the creatorloop project and touches nothing else.
-- Stores only a daily total per event kind: no visitor rows, no IP, no cookies, no identifiers.
-- The tables are not exposed to the API. The site can only call the two functions at the bottom.

create schema if not exists pixi_site;

create table if not exists pixi_site.daily (
  day  date   not null,
  kind text   not null check (kind in ('view', 'try_open', 'apk_click', 'carousel_open')),
  n    bigint not null default 0,
  primary key (day, kind)
);
alter table pixi_site.daily enable row level security;  -- no policies: nothing but the functions below can read or write

-- Add one to today's count for an event kind. Unknown kinds are ignored rather than raising.
create or replace function public.pixi_track(kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if pixi_track.kind not in ('view', 'try_open', 'apk_click', 'carousel_open') then return; end if;
  insert into pixi_site.daily as d (day, kind, n)
  values ((now() at time zone 'utc')::date, pixi_track.kind, 1)
  on conflict on constraint daily_pkey do update set n = d.n + 1;
end;
$$;

-- Totals and the last seven days, for the landing page.
create or replace function public.pixi_stats()
returns jsonb
language sql
security definer
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'total', coalesce((select jsonb_object_agg(kind, s) from (select kind, sum(n)::bigint s from pixi_site.daily group by kind) t), '{}'::jsonb),
    'week',  coalesce((select jsonb_object_agg(kind, s) from (select kind, sum(n)::bigint s from pixi_site.daily where day > (now() at time zone 'utc')::date - 7 group by kind) t), '{}'::jsonb)
  );
$$;

revoke all on function public.pixi_track(text) from public;
revoke all on function public.pixi_stats() from public;
grant execute on function public.pixi_track(text) to anon;
grant execute on function public.pixi_stats() to anon;
