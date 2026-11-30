-- StudyRavenAI: Paper tracker and Study log.
-- Additive only: two new tables, each private to its student (RLS).
-- Run in Supabase › SQL editor after 20261201_analytics.sql.

-- 1. past_papers: a past paper the student sat on their own (on paper or
--    on screen) and logged here, with the score they gave themselves.
create table if not exists public.past_papers (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  subject_id   uuid references public.subjects(id) on delete set null,
  subject_name text not null check (char_length(subject_name) between 1 and 80),
  year         int  not null check (year between 2000 and 2100),
  series       text not null check (series in ('feb_mar', 'may_jun', 'oct_nov', 'other')),
  paper        text not null check (char_length(paper) between 1 and 12),
  score        numeric check (score >= 0),
  max_score    numeric check (max_score > 0),
  done_on      date not null default current_date,
  created_at   timestamptz not null default now(),
  check (score is null or max_score is null or score <= max_score)
);
create index if not exists past_papers_user_idx on public.past_papers (user_id, done_on desc);

alter table public.past_papers enable row level security;
drop policy if exists "past_papers own select" on public.past_papers;
create policy "past_papers own select" on public.past_papers for select using (auth.uid() = user_id);
drop policy if exists "past_papers own insert" on public.past_papers;
create policy "past_papers own insert" on public.past_papers for insert with check (auth.uid() = user_id);
drop policy if exists "past_papers own update" on public.past_papers;
create policy "past_papers own update" on public.past_papers for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "past_papers own delete" on public.past_papers;
create policy "past_papers own delete" on public.past_papers for delete using (auth.uid() = user_id);

-- 2. study_sessions: time studied. "focus" rows are written when a Focus
--    timer finishes; "manual" rows are time the student adds themselves.
create table if not exists public.study_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  subject_id   uuid references public.subjects(id) on delete set null,
  subject_name text check (subject_name is null or char_length(subject_name) between 1 and 80),
  minutes      int  not null check (minutes between 1 and 600),
  kind         text not null check (kind in ('focus', 'manual')),
  ended_at     timestamptz not null default now()
);
create index if not exists study_sessions_user_idx on public.study_sessions (user_id, ended_at desc);

alter table public.study_sessions enable row level security;
drop policy if exists "study_sessions own select" on public.study_sessions;
create policy "study_sessions own select" on public.study_sessions for select using (auth.uid() = user_id);
drop policy if exists "study_sessions own insert" on public.study_sessions;
create policy "study_sessions own insert" on public.study_sessions for insert with check (auth.uid() = user_id);
drop policy if exists "study_sessions own delete" on public.study_sessions;
create policy "study_sessions own delete" on public.study_sessions for delete using (auth.uid() = user_id);
