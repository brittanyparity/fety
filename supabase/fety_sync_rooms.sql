-- Device sync (passcode rooms) — run in Supabase SQL editor for launch.
-- Room ids are SHA-256 hashes of the user’s sync code; the code itself is never stored.
-- Tighten RLS for production (rate limits, edge function, or encrypted payloads).

create table if not exists public.fety_sync_rooms (
  room_id text primary key,
  store jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.fety_sync_rooms enable row level security;

-- MVP: anon clients may read/write rooms when they know the room_id (derived from code).
-- Replace with an edge function before wide public launch if abuse becomes an issue.
create policy "fety_sync_rooms_anon_select"
  on public.fety_sync_rooms for select to anon using (true);

create policy "fety_sync_rooms_anon_upsert"
  on public.fety_sync_rooms for insert to anon with check (true);

create policy "fety_sync_rooms_anon_update"
  on public.fety_sync_rooms for update to anon using (true) with check (true);

-- Allow the browser (anon key) to read/write rows when RLS passes.
grant select, insert, update on public.fety_sync_rooms to anon;
grant select, insert, update on public.fety_sync_rooms to authenticated;