-- Security hardening.
--
-- 1. Daily AI budget per user. The ai-coach Edge Function calls bump_ai_usage()
--    before every model call; the counter is incremented atomically, so retries of
--    failed generations and parallel requests all count against the same cap.
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  calls int not null default 0,
  primary key (user_id, day)
);

-- RLS on with no policies: only the service role (the Edge Function) can touch it.
alter table public.ai_usage enable row level security;

-- Returns true if the call is allowed (and counts it), null once the cap is reached.
create or replace function public.bump_ai_usage(p_user uuid, p_limit int)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  insert into public.ai_usage as u (user_id, day, calls)
  values (p_user, current_date, 1)
  on conflict (user_id, day) do update set calls = u.calls + 1
  where u.calls < p_limit
  returning true;
$$;

revoke execute on function public.bump_ai_usage(uuid, int) from public, anon, authenticated;
grant execute on function public.bump_ai_usage(uuid, int) to service_role;

-- 2. Cap the size of the synced habit list (~1 MB is years of data for dozens of habits).
alter table public.user_habits
  drop constraint if exists user_habits_data_size;
alter table public.user_habits
  add constraint user_habits_data_size check (pg_column_size(data) < 1000000);
