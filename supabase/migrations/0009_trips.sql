-- Fitur Liburan: trips (rencana trip) + trip_items (itinerary, biaya,
-- checklist bawaan). Aman dijalankan ulang (idempotent).
--
-- Pengeluaran asli TETAP di tabel transactions; trip_items cuma nyimpen
-- transaction_id. Sengaja tanpa foreign key: transaksi & item di-push
-- terpisah dari device, item gak boleh nyangkut cuma karena transaksinya
-- belum nyampe.

create table if not exists public.trips (
  id uuid primary key, -- client-generated
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null,
  destination text not null default '',
  start_date date not null,
  end_date date not null,
  budget_amount bigint not null default 0 check (budget_amount >= 0),
  travelers integer not null default 1 check (travelers between 1 and 99),
  note text,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (end_date >= start_date),
  unique (id, household_id)
);

create table if not exists public.trip_items (
  id uuid primary key, -- client-generated
  household_id uuid not null references public.households (id) on delete cascade,
  trip_id uuid not null,
  kind text not null check (kind in ('plan', 'packing')),
  day_index integer check (day_index >= 0), -- 0 = hari ke-1, null = umum/persiapan
  time text check (time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  title text not null,
  location text,
  note text,
  cost_type text not null default 'other'
    check (cost_type in ('transport', 'stay', 'food', 'activity', 'shopping', 'other')),
  est_cost bigint not null default 0 check (est_cost >= 0),
  is_done boolean not null default false,
  transaction_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- Komposit: item gak bisa nempel ke trip punya household lain.
  foreign key (trip_id, household_id) references public.trips (id, household_id) on delete cascade
);

create index if not exists trips_household_updated_idx on public.trips (household_id, updated_at);
create index if not exists trip_items_household_updated_idx on public.trip_items (household_id, updated_at);
create index if not exists trip_items_trip_idx on public.trip_items (trip_id);

drop trigger if exists trips_set_updated_at on public.trips;
create trigger trips_set_updated_at
  before update on public.trips
  for each row execute function public.set_updated_at();

drop trigger if exists trip_items_set_updated_at on public.trip_items;
create trigger trip_items_set_updated_at
  before update on public.trip_items
  for each row execute function public.set_updated_at();

alter table public.trips enable row level security;
alter table public.trip_items enable row level security;

drop policy if exists "trips_all_household_scoped" on public.trips;
create policy "trips_all_household_scoped"
  on public.trips for all
  using (household_id = public.current_household_id())
  with check (household_id = public.current_household_id());

drop policy if exists "trip_items_all_household_scoped" on public.trip_items;
create policy "trip_items_all_household_scoped"
  on public.trip_items for all
  using (household_id = public.current_household_id())
  with check (household_id = public.current_household_id());

grant select, insert, update, delete on public.trips, public.trip_items to authenticated;

-- Realtime. Kalau role-nya gak punya privilege, migration tetap sukses —
-- tinggal toggle `trips` & `trip_items` di Dashboard -> Database -> Publications.
do $$
begin
  alter publication supabase_realtime add table public.trips, public.trip_items;
exception
  when duplicate_object then null;
  when insufficient_privilege or undefined_object then
    raise notice 'Realtime trips belum aktif, nyalain manual lewat Dashboard.';
end $$;

notify pgrst, 'reload schema';
