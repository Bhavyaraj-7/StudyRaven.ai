-- Same answer, same mark (additive; safe to run more than once).

-- 1. Every per-question mark is stored under a fingerprint (sha256) of the
--    marker version + question + mark scheme + answer. The same answer to the
--    same question then always gets the same mark, and costs no AI call.
--    Only the fingerprint and the verdict are kept, never the answer itself.
--    Service role only: RLS on, no policies.
create table if not exists public.mark_cache (
  key             text primary key,
  marker_version  text not null,
  result          jsonb not null,
  model           text,
  created_at      timestamptz not null default now()
);
alter table public.mark_cache enable row level security;

-- 2. Each mock keeps its per-question receipts (points hit and missed).
alter table public.mock_tests add column if not exists question_marks jsonb;

-- 3. "Flag this mark": a student says a mark looks wrong. Reviewers check
--    these; every outcome also feeds the marking-accuracy numbers.
create table if not exists public.mark_flags (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  mock_test_id    uuid references public.mock_tests(id) on delete set null,
  question_no     integer,
  question        text not null check (char_length(question) <= 4000),
  scheme          text check (char_length(scheme) <= 4000),
  answer          text check (char_length(answer) <= 6000),
  marks_awarded   numeric not null,
  max_marks       numeric not null,
  note            text check (char_length(note) <= 500),
  status          text not null default 'open' check (status in ('open', 'upheld', 'changed')),
  created_at      timestamptz not null default now()
);
create index if not exists mark_flags_user_idx on public.mark_flags (user_id, created_at desc);
create index if not exists mark_flags_open_idx on public.mark_flags (status, created_at);
alter table public.mark_flags enable row level security;

drop policy if exists "mark_flags own insert" on public.mark_flags;
create policy "mark_flags own insert" on public.mark_flags
  for insert with check (user_id = auth.uid());
drop policy if exists "mark_flags own select" on public.mark_flags;
create policy "mark_flags own select" on public.mark_flags
  for select using (user_id = auth.uid());
