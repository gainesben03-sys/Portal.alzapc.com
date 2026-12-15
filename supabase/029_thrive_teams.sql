-- Thrive team challenges: coworkers who chose to do a goal or challenge together, by invite link.
-- Holds only what people typed for the team to see (a display name), their progress counts and high-fives.
-- No emails, no health details. Each member's private key is stored hashed. Boards close 30 days after they end.
create table if not exists public.thrive_teams (
  code text primary key,
  client_id text not null,
  kind text not null check (kind in ('goal', 'ch')),
  ref text not null,
  name text not null,
  ends date not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists thrive_teams_client on public.thrive_teams (client_id);
alter table public.thrive_teams enable row level security; -- server only (service role); no public policies
