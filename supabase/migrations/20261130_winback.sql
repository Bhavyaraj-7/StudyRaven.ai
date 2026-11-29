-- Win back your marks (additive; safe to run more than once).
-- Every dropped mark in the error journal comes back for a retry after
-- 1, 3, 7 and 21 days (lib/winback.ts). A retry that earns the marks moves
-- it to the next gap; a miss brings it back tomorrow. Four in a row and
-- it's mastered (fixed = true).

alter table public.mistakes add column if not exists max_marks integer;
alter table public.mistakes add column if not exists review_step integer not null default 0;
alter table public.mistakes add column if not exists next_review_at timestamptz;
alter table public.mistakes add column if not exists won_back_at timestamptz;
alter table public.mistakes add column if not exists attempts integer not null default 0;
alter table public.mistakes add column if not exists last_attempt_at timestamptz;

alter table public.mistakes alter column next_review_at set default (now() + interval '1 day');

-- Existing open mistakes join the queue a day after they were made.
update public.mistakes
   set next_review_at = created_at + interval '1 day'
 where next_review_at is null and fixed = false;

create index if not exists idx_mistakes_due on public.mistakes (user_id, fixed, next_review_at);
