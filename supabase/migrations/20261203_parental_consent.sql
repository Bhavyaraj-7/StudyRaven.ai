-- StudyRavenAI: parental consent (master prompt 1b.3, DPDP Act 2023 s.9).
-- Additive and safe to run more than once. Nothing changes for students
-- until FLAG_PARENTAL_CONSENT is set to 1 in Vercel.
--
-- One row per student. A parent agrees, declines or later withdraws from
-- a signed link in their email; a student aged 18 or over can record that
-- instead. Students may read their own row; every write goes through
-- server routes with the service role.
create table if not exists public.parental_consents (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid not null unique references auth.users(id) on delete cascade,
  parent_email    text check (parent_email is null or char_length(parent_email) <= 254),
  parent_name     text check (parent_name is null or char_length(parent_name) <= 80),
  status          text not null default 'pending' check (status in ('pending', 'granted', 'declined', 'withdrawn', 'adult')),
  consent_version text not null,
  requested_at    timestamptz not null default now(),
  responded_at    timestamptz
);

alter table public.parental_consents enable row level security;
drop policy if exists "parental_consents own select" on public.parental_consents;
create policy "parental_consents own select" on public.parental_consents for select using (auth.uid() = student_id);
