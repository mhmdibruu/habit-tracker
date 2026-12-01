-- One row per user holding their habits as JSON. The app syncs the whole list
-- (last write wins), merging with local data the first time a device signs in.
create table if not exists public.user_habits (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_habits enable row level security;

create policy "Users can read their own habits"
  on public.user_habits for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own habits"
  on public.user_habits for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own habits"
  on public.user_habits for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own habits"
  on public.user_habits for delete to authenticated
  using ((select auth.uid()) = user_id);
