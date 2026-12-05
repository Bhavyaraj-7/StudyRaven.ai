-- Parent weekly report (additive; safe to run more than once).
--
-- A student invites a parent or guardian by email. The parent opens a link
-- and agrees (or not) to a short weekly summary. Parents never sign in: the
-- link carries the row id plus an HMAC signature (lib/parents.ts), checked
-- by server routes using the service role. Nothing secret is stored here,
-- and deleting the row kills the link. RLS is on with NO policies, so
-- browsers can never read or write this table directly.

create table if not exists public.parent_links (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references auth.users(id) on delete cascade,
  parent_email     text not null check (parent_email = lower(parent_email) and position('@' in parent_email) > 1),
  parent_name      text check (char_length(parent_name) <= 80),
  status           text not null default 'invited'
                     check (status in ('invited', 'active', 'declined', 'stopped')),
  -- Which wording of the consent text the parent agreed to (lib/parents.ts).
  consent_version  text,
  invited_at       timestamptz not null default now(),
  responded_at     timestamptz,
  last_report_at   timestamptz,
  unique (student_id, parent_email)
);

create index if not exists parent_links_student_idx on public.parent_links (student_id);
create index if not exists parent_links_due_idx on public.parent_links (status, last_report_at);

alter table public.parent_links enable row level security;
-- Intentionally no policies: service role only (see header).
