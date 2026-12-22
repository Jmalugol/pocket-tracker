-- Pocket feature upgrade. Run once in the Supabase SQL Editor for the
-- existing Pocket project. This preserves all rows already in public.entries.

alter table public.entries add column if not exists recurring_id text;

create table if not exists public.categories (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  name text not null check (char_length(name) between 1 and 40),
  icon text not null default '✦',
  created_at timestamptz not null default now(),
  unique (user_id, type, name)
);

create table if not exists public.budgets (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  month text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  amount numeric(12, 2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique (user_id, category, month)
);

create table if not exists public.recurring_rules (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  description text not null check (char_length(description) between 1 and 60),
  amount numeric(12, 2) not null check (amount > 0),
  category text not null,
  note text not null default '',
  frequency text not null check (frequency in ('weekly', 'monthly', 'yearly')),
  next_date date not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.entries enable row level security;
alter table public.categories enable row level security;
alter table public.budgets enable row level security;
alter table public.recurring_rules enable row level security;

-- Keep the public Data API surface restricted to signed-in users.
revoke all on public.categories, public.budgets, public.recurring_rules from anon;
grant select, insert, update, delete on public.categories, public.budgets, public.recurring_rules to authenticated;
grant select, insert, update, delete on public.entries to authenticated;

-- Policies scope every operation to the authenticated owner.
drop policy if exists "Pocket users manage own categories" on public.categories;
create policy "Pocket users manage own categories" on public.categories
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "Pocket users manage own budgets" on public.budgets;
create policy "Pocket users manage own budgets" on public.budgets
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "Pocket users manage own recurring rules" on public.recurring_rules;
create policy "Pocket users manage own recurring rules" on public.recurring_rules
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- RLS on entries already exists; add the explicit read policy required by
-- authenticated realtime subscribers if it is missing in a fresh install.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='entries' and policyname='Users can read their own entries') then
    create policy "Users can read their own entries" on public.entries for select to authenticated using ((select auth.uid()) = user_id);
  end if;
end $$;

do $$ begin
  alter publication supabase_realtime add table public.entries;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.categories;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.budgets;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.recurring_rules;
exception when duplicate_object then null; end $$;
