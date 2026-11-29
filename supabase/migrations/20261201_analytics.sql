-- First-party analytics for the admin page (additive; safe to run more than once).
-- Visits are counted per day, page and source only: no IP addresses, no
-- cookies, no user ids, no third-party trackers (DPDP: no behavioural
-- tracking of minors). Do Not Track / Global Privacy Control are honoured
-- in the browser before anything is sent.

create table if not exists public.page_views_daily (
  day     date not null,
  path    text not null check (char_length(path) <= 120),
  source  text not null check (char_length(source) <= 60),
  views   integer not null default 0,
  primary key (day, path, source)
);
alter table public.page_views_daily enable row level security; -- service role only

create or replace function public.track_page_view(p_path text, p_source text)
returns void language sql security definer set search_path = public as $$
  insert into public.page_views_daily (day, path, source, views)
  values ((now() at time zone 'Asia/Kolkata')::date, left(p_path, 120), left(p_source, 60), 1)
  on conflict (day, path, source) do update set views = public.page_views_daily.views + 1;
$$;
revoke all on function public.track_page_view(text, text) from public, anon, authenticated;

-- Where a student first came from (source, campaign, landing page), saved
-- once on their own profile when they sign up.
alter table public.profiles add column if not exists acquisition jsonb;
