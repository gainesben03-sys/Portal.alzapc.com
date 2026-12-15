-- AlzaHR Client Portal: catch-up. Runs every database update (002 to 007) in order.
-- Safe to run even if some were already run. Supabase → SQL Editor → New query → paste all → Run.

-- ===================================================================== 002_knowledge.sql
-- AlzaHR Client Portal: documents Claude uses when drafting
-- Run once in Supabase → SQL Editor → New query → Run. Safe to re-run.

create table if not exists public.knowledge (
  id text primary key,
  client_id text references public.clients(id) on delete cascade, -- null = Ben's default templates
  kind text not null check (kind in ('handbook', 'policy', 'template', 'letterhead', 'other')),
  title text not null,
  file_name text not null,
  path text not null,
  mime text not null default '',
  text text not null default '',
  chars integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists knowledge_client_idx on public.knowledge (client_id);

alter table public.knowledge enable row level security;
drop policy if exists knowledge_advisor on public.knowledge;
create policy knowledge_advisor on public.knowledge for all using (public.is_advisor()) with check (public.is_advisor());

-- Ben's default templates live in the "alza" folder of the private bucket.
drop policy if exists portal_files_insert on storage.objects;
create policy portal_files_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'client-files'
  and (public.is_advisor() or public.can_see((storage.foldername(name))[1]))
);

-- ===================================================================== 003_hires.sql
-- AlzaHR Client Portal: new hires (onboarding tracker)
-- Run once in Supabase → SQL Editor → New query → Run. Safe to re-run.

create table if not exists public.hires (
  id text primary key,
  client_id text not null references public.clients(id) on delete cascade,
  data jsonb not null,
  created_by text not null default public.me_email(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hires_client_idx on public.hires (client_id);

drop trigger if exists hires_touch on public.hires;
create trigger hires_touch before update on public.hires for each row execute function public.touch();

alter table public.hires enable row level security;
drop policy if exists hires_read on public.hires;
drop policy if exists hires_insert on public.hires;
drop policy if exists hires_update on public.hires;
drop policy if exists hires_delete on public.hires;
create policy hires_read on public.hires for select using (public.can_see(client_id));
create policy hires_insert on public.hires for insert with check (public.can_see(client_id));
create policy hires_update on public.hires for update using (public.can_see(client_id)) with check (public.can_see(client_id));
create policy hires_delete on public.hires for delete using (public.is_advisor());

-- ===================================================================== 004_esign.sql
-- AlzaHR Client Portal: built-in e-signature for offer letters and agreements.
-- Run once in Supabase → SQL Editor → New query → Run. Safe to re-run.
--
-- Signers never sign in. Each request has a long random link; the server reads and
-- writes these rows with the service key. Ben and the client's executives can read them.

create table if not exists public.signatures (
  id text primary key,                 -- the random token in the signing link
  client_id text not null references public.clients(id) on delete cascade,
  hire_id text not null,
  doc_kind text not null,              -- offer | agreement
  title text not null,
  body text not null,                  -- exactly what the signer sees and signs
  doc_hash text not null,              -- SHA-256 of body
  source_path text,                    -- the Word/PDF file it came from
  signer_name text not null,
  signer_email text not null,
  status text not null default 'sent', -- sent | viewed | signed | declined | voided
  sent_by text not null,
  sent_at timestamptz not null default now(),
  viewed_at timestamptz,
  signed_at timestamptz,
  signed_name text,
  signed_ip text,
  signed_agent text,
  decline_reason text,
  signed_path text,                    -- the signed PDF in storage
  expires_at timestamptz not null default now() + interval '30 days',
  events jsonb not null default '[]'::jsonb
);
create index if not exists signatures_hire_idx on public.signatures (hire_id);

alter table public.signatures enable row level security;
drop policy if exists signatures_read on public.signatures;
create policy signatures_read on public.signatures for select using (public.is_advisor() or public.is_exec(client_id));
-- no insert/update/delete policies: only the server (service key) writes

-- ===================================================================== 005_push.sql
-- AlzaHR Client Portal: push notifications (phone and computer alerts).
-- Run once in Supabase → SQL Editor → New query → Run. Safe to re-run.
-- Only the server reads and writes these (service key). People manage their own
-- devices and choices through the portal.

create table if not exists public.push_subs (
  endpoint text primary key,           -- one row per device/browser
  email text not null,
  sub jsonb not null,
  agent text,
  created_at timestamptz not null default now(),
  last_ok timestamptz
);
create index if not exists push_subs_email_idx on public.push_subs (lower(email));

create table if not exists public.push_prefs (
  email text primary key,              -- lower-case
  topics jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.push_subs enable row level security;
alter table public.push_prefs enable row level security;
drop policy if exists push_subs_own on public.push_subs;
create policy push_subs_own on public.push_subs for select using (lower(email) = lower(public.me_email()));
drop policy if exists push_prefs_own on public.push_prefs;
create policy push_prefs_own on public.push_prefs for select using (lower(email) = lower(public.me_email()));

-- ===================================================================== 006_pitch.sql
-- AlzaHR Client Portal: video screening (candidate pitches).
-- Run once in Supabase → SQL Editor → New query → Run. Safe to re-run.

-- Pitch videos are stored privately with the client's other files. Allow up to 50 MB per file
-- (the most a free Supabase project takes; portal recordings are usually 5-15 MB).
update storage.buckets set file_size_limit = 52428800 where id = 'client-files';

-- Fast lookup of a role from its public pitch link
create index if not exists roles_pitch_slug_idx on public.roles ((data -> 'pitch' ->> 'slug'));
create index if not exists candidates_role_idx on public.candidates ((data ->> 'roleId'));

-- Pitches Ben hasn't shared yet stay invisible to the client's team (not just hidden on screen)
drop policy if exists candidates_read on public.candidates;
create policy candidates_read on public.candidates for select using (
  public.is_advisor()
  or (public.is_member(client_id) and coalesce((data ->> 'hidden')::boolean, false) = false)
);
drop policy if exists candidates_update on public.candidates;
create policy candidates_update on public.candidates for update
  using (public.is_advisor() or (public.is_member(client_id) and coalesce((data ->> 'hidden')::boolean, false) = false))
  with check (public.is_advisor() or (public.is_member(client_id) and coalesce((data ->> 'hidden')::boolean, false) = false));

-- ===================================================================== 007_my_clients.sql
-- AlzaHR Client Portal: add Ben's current clients, their projects, and Ben's open to-dos.
-- Run once in Supabase → SQL Editor → New query → Run. Safe to re-run: it skips anything already there.
--
-- What it adds (all editable afterward in the portal):
--   Clients:  Blueprint Studios, Hensley, Students Run LA, Presidio Bay / The Main Post
--   Projects: current work for each, with steps
--   To-dos:   one or two items on Ben's "You owe" list per client (due a week out; adjust in the portal)
--   Context:  a short "Client context" note per client that Claude reads when drafting (Ben only; clients never see it)
--
-- Not added on purpose:
--   * People. Invite each client's team from Clients → [client] → People with access, so they get the sign-in email.
--   * Community Action Marin and Sausalito Yacht Club. Investigation work is confidential and does not belong in a
--     shared client portal.
--   * Quickstream Solutions and STG Group. Add them in the console if they're active.

do $$
declare
  cid text;
  due_week text := to_char(current_date + 7, 'YYYY-MM-DD');
  due_month text := to_char(current_date + 30, 'YYYY-MM-DD');
  ben jsonb := '{"name":"Ben Gaines","role":"Alza advisor"}';
  base_cfg jsonb := '{"modules":{"recruiting":true,"resources":true,"wellness":false,"board":true,"hires":true},"accent":"#19283c","escalationEmail":"","softAsks":true,"huddle":{"cadence":"weekly","day":1,"skipIfQuiet":true,"bundleReminders":true,"personalNote":""}}';

begin
  -- ================================================================== Blueprint Studios
  select id into cid from public.clients where lower(name) = lower('Blueprint Studios') limit 1;
  if cid is null then
    cid := 'blueprint';
    insert into public.clients (id, name, engagement, pilot, config)
    values (cid, 'Blueprint Studios', 'Fractional HR and recruiting', true, base_cfg || '{"accent":"#1940f8"}')
    on conflict (id) do nothing;
  end if;

  insert into public.projects (id, client_id, created_by, data) values
  ('seed-bp-training', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'name', 'Manager training series', 'status', 'active',
    'summary', 'Six sessions across the employee lifecycle, tied to ADP, plus a Manager Field Guide with clear do and don''t guidance.',
    'steps', '[{"id":"s1","text":"Session outline for all six sessions","done":true},{"id":"s2","text":"Manager Field Guide: hiring and onboarding","done":false},{"id":"s3","text":"Sessions 1-2 delivered","done":false},{"id":"s4","text":"Sessions 3-4 delivered","done":false},{"id":"s5","text":"Sessions 5-6 delivered","done":false}]'::jsonb,
    'nextMilestone', 'Manager Field Guide', 'milestoneDue', due_month)),
  ('seed-bp-avlv', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'name', 'Trade Show & AV Manager search (Las Vegas)', 'status', 'active',
    'summary', 'Full-cycle search for the Las Vegas location.',
    'steps', '[{"id":"s1","text":"Intake and scorecard","done":true},{"id":"s2","text":"Sourcing","done":false},{"id":"s3","text":"Screening","done":false},{"id":"s4","text":"Finalists to Blueprint","done":false},{"id":"s5","text":"Offer and close","done":false}]'::jsonb,
    'nextMilestone', 'Finalists to Blueprint', 'milestoneDue', due_month)),
  ('seed-bp-oe', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'name', 'Open enrollment portal', 'status', 'active',
    'summary', 'An interactive open enrollment guide for employees, shared through Happeo.',
    'steps', '[{"id":"s1","text":"Plan details and rates gathered","done":false},{"id":"s2","text":"Portal built","done":false},{"id":"s3","text":"Leadership review","done":false},{"id":"s4","text":"Shared with employees on Happeo","done":false}]'::jsonb,
    'nextMilestone', 'Portal built', 'milestoneDue', due_month)),
  ('seed-bp-ai', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'name', 'AI Use Policy', 'status', 'done',
    'summary', 'Company AI Use Policy, written at the COO''s direction.', 'steps', '[]'::jsonb, 'nextMilestone', 'Done', 'milestoneDue', to_char(current_date, 'YYYY-MM-DD'))),
  ('seed-bp-auto', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'name', 'HR celebrations and monthly digest', 'status', 'done',
    'summary', 'Automatic birthday and work anniversary emails, a monthly HR digest, and a leadership preview, run from a Google Sheet.', 'steps', '[]'::jsonb, 'nextMilestone', 'Done', 'milestoneDue', to_char(current_date, 'YYYY-MM-DD')))
  on conflict (id) do nothing;

  insert into public.actions (id, client_id, created_by, data) values
  ('seed-bp-a1', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'side', 'alza', 'kind', 'document', 'title', 'Finish the Manager Field Guide (hiring and onboarding)',
    'detail', 'Prescriptive do and don''t guidance for managers, used alongside the training series.', 'owner', ben, 'due', due_week, 'status', 'in_progress', 'attachments', '[]'::jsonb,
    'history', jsonb_build_array(jsonb_build_object('at', now(), 'by', 'Ben Gaines', 'text', 'Added to Ben''s list'))))
  on conflict (id) do nothing;

  insert into public.knowledge (id, client_id, kind, title, file_name, path, text, chars) values
  ('seed-ctx-bp', cid, 'other', 'Client context', 'client-context.txt', 'none',
   'Blueprint Studios is a multi-location events and production company (including a Las Vegas location). Leaders: Mircea (CEO) and Samar (COO). Payroll and HR system: ADP. Intranet: Happeo. Sister company: Hensley. Work so far: a six-session manager training series tied to ADP with a Manager Field Guide; an AI Use Policy written at the COO''s direction; automated birthday, anniversary and monthly digest emails; ongoing recruiting (recent roles include Director of Sales, Field Operations Supervisor, Account Manager, an EA for the COO, and a Trade Show & AV Manager in Las Vegas); an interactive open enrollment portal.', 0)
  on conflict (id) do nothing;

  -- ================================================================== Hensley
  select id into cid from public.clients where lower(name) = lower('Hensley') limit 1;
  if cid is null then
    cid := 'hensley';
    insert into public.clients (id, name, engagement, pilot, config) values (cid, 'Hensley', 'Fractional HR', false, base_cfg) on conflict (id) do nothing;
  end if;

  insert into public.projects (id, client_id, created_by, data) values
  ('seed-hs-perf', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'name', 'Performance check-ins launch', 'status', 'active',
    'summary', 'Hensley''s first formal performance process: one-page check-ins for warehouse and field roles and for office and management, with monthly one-on-ones.',
    'steps', '[{"id":"s1","text":"Check-in forms built (warehouse/field and office/management)","done":true},{"id":"s2","text":"Process adopted","done":false},{"id":"s3","text":"Managers trained","done":false},{"id":"s4","text":"First reviews (December)","done":false},{"id":"s5","text":"Tracking begins (Q1 2027)","done":false},{"id":"s6","text":"Mid-year reviews (June 2027)","done":false}]'::jsonb,
    'nextMilestone', 'Managers trained', 'milestoneDue', '2026-11-30')),
  ('seed-hs-401k', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'name', '401(k) alignment with Blueprint', 'status', 'active',
    'summary', 'Bring Hensley''s 401(k) plan in line with Blueprint Studios'' plan.',
    'steps', '[{"id":"s1","text":"Compare plan documents","done":false},{"id":"s2","text":"Recommend changes","done":false},{"id":"s3","text":"Provider updates made","done":false},{"id":"s4","text":"Employees notified","done":false}]'::jsonb,
    'nextMilestone', 'Recommend changes', 'milestoneDue', due_month))
  on conflict (id) do nothing;

  insert into public.actions (id, client_id, created_by, data) values
  ('seed-hs-a1', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'side', 'alza', 'kind', 'document', 'title', 'Manager training on the new check-in forms',
    'detail', 'Coaching-focused session: monthly one-on-ones, no-surprises feedback, and how to use the five focus areas.', 'owner', ben, 'due', due_week, 'status', 'not_started', 'attachments', '[]'::jsonb,
    'history', jsonb_build_array(jsonb_build_object('at', now(), 'by', 'Ben Gaines', 'text', 'Added to Ben''s list'))))
  on conflict (id) do nothing;

  insert into public.knowledge (id, client_id, kind, title, file_name, path, text, chars) values
  ('seed-ctx-hs', cid, 'other', 'Client context', 'client-context.txt', 'none',
   'Hensley is a sister company of Blueprint Studios with warehouse and field roles (warehouse, installers, drivers) and office and management roles. It is standing up its first formal performance process, kept simple: one-page check-ins rated Exceeding / Meeting / Needs Focus. Warehouse focus areas: Attendance & Reliability, Teamwork & Attitude, Communication, Ability to Do the Job, Safety & Responsibility. Office focus areas: Communication, Teamwork, Results, Initiative & Problem-Solving, Reliability. Managers hold at least monthly one-on-ones. Rollout: adopt Oct 2026, train managers Oct-Nov 2026, first reviews Dec 2026, tracking Q1 2027, mid-year reviews June 2027. Also aligning the 401(k) plan with Blueprint''s.', 0)
  on conflict (id) do nothing;

  -- ================================================================== Students Run LA
  select id into cid from public.clients where lower(name) in (lower('Students Run LA'), lower('SRLA')) limit 1;
  if cid is null then
    cid := 'srla';
    insert into public.clients (id, name, engagement, pilot, config) values (cid, 'Students Run LA', 'Fractional HR', false, base_cfg) on conflict (id) do nothing;
  end if;

  insert into public.projects (id, client_id, created_by, data) values
  ('seed-srla-perf', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'name', 'Growth & Impact Plan', 'status', 'active',
    'summary', 'SRLA''s first-year performance program: annual plan, quarterly check-ins, and an annual review rated Exceeding / Meeting / Developing.',
    'steps', '[{"id":"s1","text":"Performance package built (plan, check-in, review, manager guide)","done":true},{"id":"s2","text":"Leadership sign-off","done":false},{"id":"s3","text":"Manager walkthrough","done":false},{"id":"s4","text":"First quarterly check-ins","done":false}]'::jsonb,
    'nextMilestone', 'Leadership sign-off', 'milestoneDue', due_month))
  on conflict (id) do nothing;

  insert into public.knowledge (id, client_id, kind, title, file_name, path, text, chars) values
  ('seed-ctx-srla', cid, 'other', 'Client context', 'client-context.txt', 'none',
   'Students Run LA is a nonprofit; CEO Gaby Arvizu. Performance program: the Growth & Impact Plan, built on four themes (Empowerment, Clarity, Development, Impact), with an annual plan, quarterly check-ins, an annual review with three ratings (Exceeding / Meeting / Developing) and a manager guide. Past work includes job description reviews and an ongoing HR services proposal.', 0)
  on conflict (id) do nothing;

  -- ================================================================== Presidio Bay / The Main Post
  select id into cid from public.clients where lower(name) like '%presidio%' or lower(name) like '%main post%' limit 1;
  if cid is null then
    cid := 'presidio-bay';
    insert into public.clients (id, name, engagement, pilot, config) values (cid, 'Presidio Bay / The Main Post', 'Fractional HR and PEO exit', false, base_cfg || '{"accent":"#7a1f2b"}') on conflict (id) do nothing;
  end if;

  insert into public.projects (id, client_id, created_by, data) values
  ('seed-pb-peo', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'name', 'Leaving TriNet: Rippling + IMA Benefits', 'status', 'active',
    'summary', 'Move off the TriNet PEO to Rippling for payroll and IMA for benefits, live April 1, 2027.',
    'steps', '[{"id":"s1","text":"TriNet agreement reviewed for exit costs","done":true},{"id":"s2","text":"Proposals compared (TriNet, Paylocity, Rippling, IMA)","done":true},{"id":"s3","text":"Rippling and IMA selected","done":true},{"id":"s4","text":"Out-of-pocket gap plan (threshold HRA)","done":false},{"id":"s5","text":"Rippling implementation","done":false},{"id":"s6","text":"Benefits open enrollment","done":false},{"id":"s7","text":"Go-live April 1, 2027","done":false}]'::jsonb,
    'nextMilestone', 'Out-of-pocket gap plan', 'milestoneDue', due_month)),
  ('seed-pb-time', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'name', 'Timekeeping training for managers', 'status', 'active',
    'summary', 'An on-demand training for managers of the new non-exempt team members.',
    'steps', '[{"id":"s1","text":"Training deck built","done":true},{"id":"s2","text":"Uploaded to TriNet","done":false},{"id":"s3","text":"Managers complete it","done":false}]'::jsonb,
    'nextMilestone', 'Managers complete it', 'milestoneDue', due_month)),
  ('seed-pb-onb', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'name', 'New hire onboarding', 'status', 'active',
    'summary', 'Offer letters and agreements from your templates, e-signature, and welcome and first-day emails, now run through the portal''s New hires.',
    'steps', '[{"id":"s1","text":"Onboarding presentation","done":true},{"id":"s2","text":"Offer letter and agreement templates in the portal","done":false},{"id":"s3","text":"Welcome and first-day emails set up","done":false},{"id":"s4","text":"First hire run through the portal","done":false}]'::jsonb,
    'nextMilestone', 'Templates in the portal', 'milestoneDue', due_month))
  on conflict (id) do nothing;

  insert into public.actions (id, client_id, created_by, data) values
  ('seed-pb-a1', cid, 'ben@alzapc.com', jsonb_build_object('clientId', cid, 'side', 'alza', 'kind', 'document', 'title', 'Threshold HRA proposal to close the out-of-pocket gap',
    'detail', 'The new plan''s out-of-pocket maximum is roughly double the current one. Propose a threshold HRA to bridge it, with cost.', 'owner', ben, 'due', due_week, 'status', 'in_progress', 'attachments', '[]'::jsonb,
    'history', jsonb_build_array(jsonb_build_object('at', now(), 'by', 'Ben Gaines', 'text', 'Added to Ben''s list'))))
  on conflict (id) do nothing;

  insert into public.knowledge (id, client_id, kind, title, file_name, path, text, chars) values
  ('seed-ctx-pb', cid, 'other', 'Client context', 'client-context.txt', 'none',
   'Presidio Bay Ventures and The Main Post (TMP). Brand color: maroon. Currently on the TriNet PEO; moving to Rippling (payroll) and IMA (benefits) with go-live April 1, 2027. Main concern raised: the new plan''s out-of-pocket maximum is roughly double, so a threshold HRA is proposed to bridge it. Has added several non-exempt employees; managers have an on-demand timekeeping training. Past work: a branded onboarding presentation, a California-compliant internship approach (paid arrangement when there is no academic credit), and a Washington internship offer letter template. Wants offer letters and agreements generated from their templates with a pre-start welcome email.', 0)
  on conflict (id) do nothing;
end $$;

-- character counts for the context notes
update public.knowledge set chars = length(text) where id like 'seed-ctx-%' and chars = 0;

-- ===================================================================== 020_perform.sql
-- Alza Perform: performance reviews and improvement plans. One row per review.
-- Reviews are sensitive, so the browser never reads this table directly: every read and write goes
-- through the portal's server, which checks who's asking (the person's manager, the review admins
-- picked in settings, or Ben). Only Ben can read it straight from the database.
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run more than once.
create table if not exists public.perform_reviews (
  id text primary key,
  client_id text not null references public.clients(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists perform_client_idx on public.perform_reviews (client_id, created_at desc);
create index if not exists perform_person_idx on public.perform_reviews ((data ->> 'personId'));
create index if not exists perform_self_idx on public.perform_reviews ((data -> 'self' ->> 'token'));
create index if not exists perform_share_idx on public.perform_reviews ((data -> 'share' ->> 'token'));
alter table public.perform_reviews enable row level security;
drop policy if exists perform_read on public.perform_reviews;
create policy perform_read on public.perform_reviews for select using (public.is_advisor());
drop policy if exists perform_write on public.perform_reviews;
create policy perform_write on public.perform_reviews for all using (public.is_advisor()) with check (public.is_advisor());
drop trigger if exists perform_touch on public.perform_reviews;
create trigger perform_touch before update on public.perform_reviews for each row execute function public.touch();

-- Required training (compliance): one row per person per course per cycle, with the certificate or
-- sign-off that proves it. Every read and write goes through the portal's server, which checks who's
-- asking. Only Ben can read it straight from the database. Records stay after someone leaves.
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run more than once.
create table if not exists public.training_records (
  id text primary key,
  client_id text not null references public.clients(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists training_client_idx on public.training_records (client_id, created_at desc);
create index if not exists training_person_idx on public.training_records ((data ->> 'personId'));
create index if not exists training_token_idx on public.training_records ((data ->> 'token'));
alter table public.training_records enable row level security;
drop policy if exists training_read on public.training_records;
create policy training_read on public.training_records for select using (public.is_advisor());
drop policy if exists training_write on public.training_records;
create policy training_write on public.training_records for all using (public.is_advisor()) with check (public.is_advisor());
drop trigger if exists training_touch on public.training_records;
create trigger training_touch before update on public.training_records for each row execute function public.touch();

-- ===== 022_pulse.sql =====
-- Alza Pulse: employee surveys. Three tables, every read and write through the portal's server.
-- Responses are kept apart from invitations on purpose: an anonymous answer has no name, email,
-- invite link or time of day on it, so nobody (Ben included) can trace it back to a person.
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run more than once.
create table if not exists public.pulse_surveys (
  id text primary key,
  client_id text not null references public.clients(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pulse_surveys_client_idx on public.pulse_surveys (client_id, created_at desc);
create index if not exists pulse_surveys_open_idx on public.pulse_surveys ((data ->> 'openToken'));

create table if not exists public.pulse_invites (
  token text primary key,
  survey_id text not null references public.pulse_surveys(id) on delete cascade,
  client_id text not null references public.clients(id) on delete cascade,
  done boolean not null default false,
  data jsonb not null default '{}'::jsonb
);
create index if not exists pulse_invites_survey_idx on public.pulse_invites (survey_id);

create table if not exists public.pulse_responses (
  id text primary key,
  survey_id text not null references public.pulse_surveys(id) on delete cascade,
  client_id text not null references public.clients(id) on delete cascade,
  day date not null default current_date,
  data jsonb not null default '{}'::jsonb
);
create index if not exists pulse_responses_survey_idx on public.pulse_responses (survey_id);

alter table public.pulse_surveys enable row level security;
alter table public.pulse_invites enable row level security;
alter table public.pulse_responses enable row level security;
drop policy if exists pulse_surveys_all on public.pulse_surveys;
create policy pulse_surveys_all on public.pulse_surveys for all using (public.is_advisor()) with check (public.is_advisor());
drop policy if exists pulse_invites_all on public.pulse_invites;
create policy pulse_invites_all on public.pulse_invites for all using (public.is_advisor()) with check (public.is_advisor());
drop policy if exists pulse_responses_all on public.pulse_responses;
create policy pulse_responses_all on public.pulse_responses for all using (public.is_advisor()) with check (public.is_advisor());
drop trigger if exists pulse_surveys_touch on public.pulse_surveys;
create trigger pulse_surveys_touch before update on public.pulse_surveys for each row execute function public.touch();

-- ===== 023_inbox.sql =====
-- Email to work: emails Ben forwards (or pastes) and what each became. Ben's side only.
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run more than once.
create table if not exists public.inbox_items (
  id text primary key,
  client_id text references public.clients(id) on delete set null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists inbox_items_created_idx on public.inbox_items (created_at desc);
create index if not exists inbox_items_email_idx on public.inbox_items ((data ->> 'emailId'));
alter table public.inbox_items enable row level security;
drop policy if exists inbox_items_all on public.inbox_items;
create policy inbox_items_all on public.inbox_items for all using (public.is_advisor()) with check (public.is_advisor());
drop trigger if exists inbox_items_touch on public.inbox_items;
create trigger inbox_items_touch before update on public.inbox_items for each row execute function public.touch();

-- Discipline documentation: write-ups, email recaps and file notes, plus discipline templates.
-- Private to each company's executives and Ben. The portal reads and writes these through the
-- server, which checks who's asking; the table itself is Ben-only.
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run more than once.

-- "Discipline template" as a document type in setup
alter table public.knowledge drop constraint if exists knowledge_kind_check;
alter table public.knowledge add constraint knowledge_kind_check check (kind in ('handbook', 'policy', 'template', 'discipline', 'letterhead', 'other'));

create table if not exists public.discipline_records (
  id text primary key,
  client_id text not null references public.clients(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists discipline_client_idx on public.discipline_records (client_id, created_at desc);
create index if not exists discipline_person_idx on public.discipline_records (client_id, (data ->> 'personId'));
alter table public.discipline_records enable row level security;
drop policy if exists discipline_all on public.discipline_records;
create policy discipline_all on public.discipline_records for all using (public.is_advisor()) with check (public.is_advisor());
drop trigger if exists discipline_touch on public.discipline_records;
create trigger discipline_touch before update on public.discipline_records for each row execute function public.touch();

-- Outbox: emails waiting for approval before they go out, and Ben's notes saved for one daily summary.
-- The portal reads and writes these through the server, which checks who's asking; the table itself is Ben-only.
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run more than once.

create table if not exists public.outbox (
  id text primary key,
  client_id text references public.clients(id) on delete cascade,
  status text not null default 'held',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists outbox_status_idx on public.outbox (status, created_at);
create index if not exists outbox_client_idx on public.outbox (client_id, status, created_at desc);
alter table public.outbox enable row level security;
drop policy if exists outbox_all on public.outbox;
create policy outbox_all on public.outbox for all using (public.is_advisor()) with check (public.is_advisor());
drop trigger if exists outbox_touch on public.outbox;
create trigger outbox_touch before update on public.outbox for each row execute function public.touch();

-- One-click links in review emails: each link works once. This table remembers which were used.
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run more than once.
-- Until it's run, links still work but can be used more than once before they expire.
create table if not exists public.link_uses (
  id text primary key,
  email text not null,
  used_at timestamptz not null default now()
);
alter table public.link_uses enable row level security;
drop policy if exists link_uses_all on public.link_uses;
create policy link_uses_all on public.link_uses for all using (public.is_advisor()) with check (public.is_advisor());

-- 027: The Pause. Counts only: one row each time someone opens, starts or finishes a monthly Pause.
-- No names, emails or reflections are ever stored. Only the server (service role) reads or writes it.
create table if not exists public.pause_events (
  id bigint generated always as identity primary key,
  client_id text not null references public.clients(id) on delete cascade,
  month text not null,            -- yyyy-mm
  kind text not null check (kind in ('visit', 'start', 'complete', 'coach')),
  at timestamptz not null default now()
);
create index if not exists pause_events_client_month on public.pause_events (client_id, month);
alter table public.pause_events enable row level security;
-- no policies on purpose: browsers can't read or write this table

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

-- ===================================================================== 029_thrive_teams.sql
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

-- ===================================================================== 030_thrive_saves.sql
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
