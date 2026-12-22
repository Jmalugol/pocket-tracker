-- Run in your Supabase project's SQL Editor.
create table if not exists public.entries (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  description text not null check (char_length(description) between 1 and 60),
  amount numeric(12, 2) not null check (amount > 0),
  date date not null,
  category text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table public.entries enable row level security;

create policy "Users can read their own entries"
on public.entries for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can add their own entries"
on public.entries for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their own entries"
on public.entries for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete their own entries"
on public.entries for delete to authenticated
using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.entries to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.entries;
exception when duplicate_object then null;
end $$;
