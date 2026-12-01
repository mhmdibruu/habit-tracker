-- AI coaching: cached AI-generated nudges and reflection summaries.
-- The `ai-coach` Edge Function reads public.user_habits, asks Gemini (free tier) for
-- an insight, and stores it here so each one is generated at most a few times
-- per period instead of on every app open.
create table if not exists public.ai_insights (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- 'nudge' (daily coaching), 'weekly' or 'monthly' (reflection summaries)
  kind text not null check (kind in ('nudge', 'weekly', 'monthly')),
  -- The user's local date the insight was generated for (YYYY-MM-DD).
  period_key text not null,
  content jsonb not null,
  model text not null,
  -- How many times the user regenerated this insight (capped by the function).
  refreshes int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, kind, period_key)
);

create index if not exists ai_insights_user_kind_idx
  on public.ai_insights (user_id, kind, period_key desc);

alter table public.ai_insights enable row level security;

-- Users can read their own insights. Writes happen only from the Edge Function
-- with the service role, so there are no insert/update policies for clients.
create policy "Users can read their own insights"
  on public.ai_insights for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can delete their own insights"
  on public.ai_insights for delete to authenticated
  using ((select auth.uid()) = user_id);
