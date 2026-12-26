-- Transaksi rutin, tabungan liburan, pelunasan patungan, langganan notifikasi.
-- Aman dijalankan ulang. Butuh 0009_trips.sql duluan.

create table if not exists public.recurring_rules (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  wallet_id uuid not null references public.wallets (id),
  category_id uuid not null references public.categories (id),
  user_id uuid not null references auth.users (id),
  amount bigint not null check (amount > 0),
  type text not null check (type in ('income', 'expense')),
  note text,
  frequency text not null check (frequency in ('weekly', 'monthly', 'yearly')),
  anchor_date date not null, -- tanggal/hari patokan jadwal
  active_from date not null, -- jadwal sebelum tanggal ini gak dibikinin
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.trip_savings (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  trip_id uuid not null,
  user_id uuid not null references auth.users (id),
  amount bigint not null check (amount > 0),
  date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (trip_id, household_id) references public.trips (id, household_id) on delete cascade
);

create table if not exists public.settlements (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  from_user_id uuid not null references auth.users (id),
  to_user_id uuid not null references auth.users (id),
  amount bigint not null check (amount > 0),
  date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (from_user_id <> to_user_id)
);

do $$
declare t text;
begin
  foreach t in array array['recurring_rules', 'trip_savings', 'settlements'] loop
    execute format('create index if not exists %I on public.%I (household_id, updated_at)', t || '_household_updated_idx', t);
    execute format('drop trigger if exists %I on public.%I', t || '_set_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_set_updated_at', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_all_household_scoped', t);
    execute format('create policy %I on public.%I for all using (household_id = public.current_household_id()) with check (household_id = public.current_household_id())', t || '_all_household_scoped', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception
      when duplicate_object then null;
      when insufficient_privilege or undefined_object then
        raise notice 'Realtime % belum aktif, nyalain manual lewat Dashboard.', t;
    end;
  end loop;
end $$;

-- Langganan notifikasi: per device, cuma bisa diakses pemiliknya. Cron
-- pengingat baca lewat service role.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  timezone text not null default 'Asia/Jakarta',
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists "push_subscriptions_own" on public.push_subscriptions;
create policy "push_subscriptions_own"
  on public.push_subscriptions for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, delete on public.push_subscriptions to service_role;
grant select on public.transactions to service_role;

notify pgrst, 'reload schema';
