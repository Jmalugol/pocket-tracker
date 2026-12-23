-- Run after supabase-upgrade.sql for savings goals, synced user preferences,
-- and the Supabase advisor fix for public.rls_auto_enable().
-- Savings goals, per-user product preferences, and removal of the broad
-- EXECUTE grant flagged on the existing event-trigger helper.
create table if not exists public.goals (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 50),
  target numeric(12,2) not null check (target > 0),
  saved numeric(12,2) not null default 0 check (saved >= 0),
  target_date date not null,
  created_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  id text primary key,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.goals enable row level security;
alter table public.user_settings enable row level security;
revoke all on public.goals, public.user_settings from anon;
grant select, insert, update, delete on public.goals, public.user_settings to authenticated;

drop policy if exists "Pocket users manage own goals" on public.goals;
create policy "Pocket users manage own goals" on public.goals
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "Pocket users manage own settings" on public.user_settings;
create policy "Pocket users manage own settings" on public.user_settings
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

do $$ begin
  alter publication supabase_realtime add table public.goals;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.user_settings;
exception when duplicate_object then null; end $$;

-- The event trigger still invokes this function internally; browser roles do
-- not need EXECUTE privileges to create or alter tables through the trigger.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
