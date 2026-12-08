-- 028: Alza Thrive (Move + Reset). Counts only: one row each time someone opens Thrive or starts or
-- finishes an activity. No names, emails or devices are ever stored. Only the server reads or writes it.
create table if not exists public.thrive_events (
  id bigint generated always as identity primary key,
  client_id text not null references public.clients(id) on delete cascade,
  month text not null,            -- yyyy-mm
  kind text not null check (kind in ('visit', 'start', 'complete')),
  item text not null default 'home',
  at timestamptz not null default now()
);
create index if not exists thrive_events_client_month on public.thrive_events (client_id, month);
alter table public.thrive_events enable row level security;
-- no policies on purpose: browsers can't read or write this table
