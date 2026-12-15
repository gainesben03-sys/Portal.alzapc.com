-- Thrive "keep your progress": optional, by email link. We keep a one-way fingerprint of the email (never the email
-- itself) and the person's Thrive progress (goals, challenges, favorites). Delete erases the progress for good.
create table if not exists public.thrive_saves (
  id text primary key, -- client id + email fingerprint
  client_id text not null,
  data jsonb,
  sent_at timestamptz,
  deleted_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists thrive_saves_client on public.thrive_saves (client_id);
alter table public.thrive_saves enable row level security; -- server only (service role); no public policies
