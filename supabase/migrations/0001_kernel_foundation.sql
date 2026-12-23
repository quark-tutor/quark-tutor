-- Quark Tutor (quarktutor.org) — Migration 0001: Trusted Kernel & Fixed Cartridge Contract
-- Clean-start foundation implementing docs/02-kernel-cartridge-contract.md.
-- Adding new Educational Cartridges (Cartridge #1 through #500) requires ZERO schema migrations.

create extension if not exists "pgcrypto";

-- ===========================================================================
-- 1. Families, Guardians, Children & Paired Devices (Kernel Identity)
-- ===========================================================================

create table families (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  timezone    text not null default 'Pacific/Honolulu',
  family_seed bytea not null default gen_random_bytes(32),
  created_at  timestamptz not null default now()
);

create table guardians (
  id            uuid primary key default gen_random_uuid(),
  family_id     uuid not null references families(id) on delete cascade,
  auth_user_id  uuid unique,
  display_name  text not null,
  email         text,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create type reading_band as enum ('read_to', 'reads_alone', 'chapter_books', 'fluent');
create type input_pref   as enum ('talk', 'tap', 'either');
create type child_sex    as enum ('boy', 'girl');

-- Note: `nickname` is strictly for `/parent` tabs and guardian digests; never sent to Cartridges or TTS.
create table children (
  id             uuid primary key default gen_random_uuid(),
  family_id      uuid not null references families(id) on delete cascade,
  nickname       text not null,
  birth_month    date not null,
  sex            child_sex,
  reading        reading_band not null default 'reads_alone',
  input          input_pref not null default 'either',
  interests      text[] not null default '{}',
  careful_about  text,
  -- The guardian's Omakase appetite lever: how much of the day's learning the tutor brings.
  -- 'appetizer' = Wonder Wall curiosity; 'focused' = Wonder Wall + chosen rigorous subjects;
  -- 'full' = the full grade-level curriculum spine.
  omakase_tier   text not null default 'appetizer' check (omakase_tier in ('appetizer', 'focused', 'full')),
  child_seed     bytea not null default gen_random_bytes(32),
  created_at     timestamptz not null default now()
);

create table devices (
  id             uuid primary key default gen_random_uuid(),
  family_id      uuid not null references families(id) on delete cascade,
  child_id       uuid not null references children(id) on delete cascade,
  label          text not null default 'Tablet',
  token_hash     text unique not null,
  stt_tier       text not null default 'auto' check (stt_tier in ('auto', 'webgpu', 'cloud')),
  paired_at      timestamptz not null default now(),
  revoked_at     timestamptz
);

-- ===========================================================================
-- 2. Family Beliefs, Equal-Say Governance & Blackballs
-- ===========================================================================

create table values_points (
  number        int primary key check (number between 1 and 24),
  area          text not null,
  name          text not null,
  kid_question  text not null
);

create type when_setting   as enum ('anytime', 'from_age', 'parent_led', 'never');
create type perspective    as enum ('family_tradition', 'several_fairly', 'omitted');
create type political_lean as enum ('progressive', 'moderate', 'conservative', 'unset');

create table values_packs (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,
  name        text not null,
  reviewed    boolean not null default false,
  source_url  text,
  version     int not null default 1
);

create table values_profiles (
  family_id       uuid primary key references families(id) on delete cascade,
  pack_id         uuid references values_packs(id),
  statement       text,
  political_lean  political_lean not null default 'unset',
  policy_document text,
  policy_hash     text,
  updated_at      timestamptz not null default now()
);

create table values_settings (
  family_id     uuid not null references families(id) on delete cascade,
  point_number  int not null references values_points(number),
  when_setting  when_setting not null default 'parent_led',
  from_age      int,
  perspective   perspective not null default 'several_fairly',
  note_to_tutor text,
  disputed      boolean not null default false,
  updated_by    uuid references guardians(id),
  updated_at    timestamptz not null default now(),
  primary key (family_id, point_number)
);

-- Rule 2: Any guardian can place a blackball; only that guardian can lift it.
create table blackballs (
  id            uuid primary key default gen_random_uuid(),
  family_id     uuid not null references families(id) on delete cascade,
  point_number  int references values_points(number),
  cartridge_id  text,
  topic         text,
  placed_by     uuid not null references guardians(id),
  placed_at     timestamptz not null default now(),
  lifted_at     timestamptz,
  check (point_number is not null or cartridge_id is not null or topic is not null)
);

-- ===========================================================================
-- 3. Fixed Cartridge Contract — Point 1: Canonical Skills & Cartridge Registry
-- ===========================================================================

-- Real topics rarely sit in one box, so a skill, a Cartridge and a unit each name every domain
-- they belong to (`domains text[]`, GIN-indexed) instead of one rigid domain column.
create table skills (
  key                       text primary key,
  domains                   text[] not null check (cardinality(domains) >= 1),
  title                     text not null,
  summary                   text,
  search_terms              text[] not null default '{}',
  grade_band                text,
  prerequisites             text[] not null default '{}',
  recommended_cartridge_id  text,
  created_at                timestamptz not null default now()
);
create index on skills using gin (domains);

-- `kind` separates Wonder Wall exploration from rigorous work:
--   'exploration'                       sparks curiosity; no syllabus, so skills are optional.
--   'practice' | 'course' | 'benchmark' teach or measure, so each must name at least one skill.
create table cartridges (
  id            text primary key,
  version       text not null,
  title         text not null,
  summary       text not null,
  status        text not null default 'dev_only' check (status in ('dev_only', 'approved')),
  kind          text not null default 'exploration' check (kind in ('exploration', 'practice', 'course', 'benchmark')),
  domains       text[] not null default '{}',
  min_age       int not null default 6,
  max_age       int not null default 14,
  skill_keys    text[] not null default '{}',
  capabilities  text[] not null default '{}',
  schemas       jsonb not null default '{}'::jsonb,
  bundle_hash   text,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now(),
  constraint cartridges_rigorous_needs_skill check (kind = 'exploration' or cardinality(skill_keys) >= 1)
);
create index on cartridges using gin (domains);

alter table skills
  add constraint skills_recommended_cartridge_fk
  foreign key (recommended_cartridge_id) references cartridges(id) on delete set null;

-- ===========================================================================
-- 4. Fixed Cartridge Contract — Point 2: Family Lineup & Settings
-- ===========================================================================

create table family_cartridges (
  id             uuid primary key default gen_random_uuid(),
  family_id      uuid not null references families(id) on delete cascade,
  child_id       uuid references children(id) on delete cascade, -- null = family-wide setting
  cartridge_id   text not null references cartridges(id) on delete cascade,
  enabled        boolean not null default true,
  slots_per_day  int not null default 1 check (slots_per_day between 0 and 5),
  settings       jsonb not null default '{}'::jsonb,
  updated_by     uuid references guardians(id),
  updated_at     timestamptz not null default now(),
  unique nulls not distinct (family_id, child_id, cartridge_id)
);

-- ===========================================================================
-- 5. Fixed Cartridge Contract — Point 3: Shared Commons Units & Assignments
-- ===========================================================================

create table content_items (
  id            uuid primary key default gen_random_uuid(),
  source_slug   text not null,
  external_id   text not null,
  media_type    text not null check (media_type in ('image', 'audio', 'text', 'diagram')),
  title         text,
  creator       text,
  license       text not null,
  attribution   text not null,
  r2_key        text,
  source_url    text not null,
  approved      boolean not null default false,
  flags         text[] not null default '{}',
  metadata      jsonb not null default '{}'::jsonb,
  unique (source_slug, external_id)
);

-- A unit carries every domain and subject tag it spans (Pont du Gard: history, geography and
-- structural engineering at once). `skill_keys` may be empty only under an 'exploration'
-- Cartridge; the trigger below enforces that against the parent Cartridge's `kind`.
create table curriculum_units (
  id                uuid primary key default gen_random_uuid(),
  cartridge_id      text not null references cartridges(id) on delete cascade,
  skill_keys        text[] not null default '{}',
  domains           text[] not null default '{}',
  subject_tags      text[] not null default '{}',
  reading_band      reading_band not null,
  lens              text,
  values_points     int[] not null default '{}',
  framing           perspective not null default 'several_fairly',
  content_item_ids  uuid[] not null default '{}',
  schema_version    int not null default 1,
  payload           jsonb not null,
  approved          boolean not null default false,
  created_at        timestamptz not null default now()
);
create index on curriculum_units (cartridge_id, reading_band) where approved;
create index on curriculum_units using gin (domains);
create index on curriculum_units using gin (subject_tags);

-- A unit under a rigorous Cartridge ('practice', 'course', 'benchmark') must name at least one
-- skill. Security definer so the parent Cartridge is always read, whatever row-level security
-- shows the writer; a missing parent is left to the foreign key.
create or replace function enforce_curriculum_unit_skill_keys() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  parent_kind text;
begin
  select kind into parent_kind from cartridges where id = new.cartridge_id;
  if parent_kind is not null and parent_kind <> 'exploration' and cardinality(new.skill_keys) < 1 then
    raise exception 'enforce_curriculum_unit_skill_keys: a unit under the % Cartridge "%" must name at least one skill key',
      parent_kind, new.cartridge_id
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger curriculum_units_skill_keys
  before insert or update on curriculum_units
  for each row execute function enforce_curriculum_unit_skill_keys();

create table assignments (
  id              uuid primary key default gen_random_uuid(),
  family_id       uuid not null references families(id) on delete cascade,
  child_id        uuid not null references children(id) on delete cascade,
  week_start      date not null,
  scheduled_day   date not null,
  cartridge_id    text not null references cartridges(id),
  unit_id         uuid references curriculum_units(id),
  status          text not null default 'review' check (status in ('review', 'live', 'done', 'struck')),
  policy          text not null default 'pending' check (policy in ('pending', 'passed', 'blocked')),
  policy_notes    jsonb,
  created_at      timestamptz not null default now()
);
create index on assignments (child_id, scheduled_day, status);

-- ===========================================================================
-- 6. Fixed Cartridge Contract — Point 4: Per-Child Save Blob
-- ===========================================================================

create table cartridge_states (
  child_id        uuid not null references children(id) on delete cascade,
  family_id       uuid not null references families(id) on delete cascade,
  cartridge_id    text not null references cartridges(id) on delete cascade,
  schema_version  int not null default 1,
  revision        bigint not null default 0,
  state           jsonb not null default '{}'::jsonb check (octet_length(state::text) <= 65536),
  updated_at      timestamptz not null default now(),
  primary key (child_id, cartridge_id)
);

-- ===========================================================================
-- 7. Fixed Cartridge Contract — Point 5: Monthly-Partitioned Learning Events
-- ===========================================================================

create table sessions (
  id            uuid primary key default gen_random_uuid(),
  family_id     uuid not null references families(id) on delete cascade,
  child_id      uuid not null references children(id) on delete cascade,
  device_id     uuid references devices(id),
  started_at    timestamptz not null default now(),
  ended_at      timestamptz,
  ended_reason  text check (ended_reason in ('child_left', 'done_today', 'rushing', 'parent', 'error'))
);

-- `mode`: 'explore' (Wonder Wall), 'teach' (demonstrate first), 'practice' (hints allowed),
-- 'check' (unassisted, hints_used = 0), 'benchmark' (outside-yardstick exam, never hinted).
create table learning_events (
  id              uuid not null default gen_random_uuid(),
  family_id       uuid not null references families(id) on delete cascade,
  child_id        uuid not null references children(id) on delete cascade,
  session_id      uuid not null references sessions(id) on delete cascade,
  cartridge_id    text not null references cartridges(id),
  assignment_id   uuid references assignments(id),
  skill_keys      text[] not null default '{}',
  mode            text not null check (mode in ('explore', 'teach', 'practice', 'check', 'benchmark')),
  outcome         text not null check (outcome in ('right', 'close', 'hint', 'miss', 'dont_know', 'handoff', 'info')),
  hints_used      int not null default 0 check (hints_used >= 0),
  duration_ms     int check (duration_ms >= 0),
  rushed          boolean not null default false,
  input_mode      text check (input_mode in ('talk', 'tap', 'type')),
  -- Guardian-private fields (never exported to opt-in research):
  child_input     text,
  parent_summary  text check (parent_summary is null or char_length(parent_summary) <= 240),
  -- Anonymizable structured metrics (numbers/booleans/enums only):
  telemetry       jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  primary key (id, created_at)
) partition by range (created_at);

-- Thirteen monthly partitions, learning_events_2026_12 through learning_events_2027_12.
-- A later migration adds the months after December 2027; each new partition is a table of its
-- own in `public`, so it must also `enable row level security` (section 10).
do $$
declare
  month_start date := date '2026-12-01';
begin
  while month_start <= date '2027-12-01' loop
    execute format(
      'create table %I partition of learning_events for values from (%L) to (%L)',
      'learning_events_' || to_char(month_start, 'YYYY_MM'),
      month_start,
      (month_start + interval '1 month')::date
    );
    month_start := (month_start + interval '1 month')::date;
  end loop;
end $$;

create index on learning_events (child_id, created_at desc);
create index on learning_events (cartridge_id, outcome);

-- ===========================================================================
-- 8. Fixed Cartridge Contract — Point 6: Skill Mastery & Delayed Recall Queue
-- ===========================================================================

-- `place` is the delayed-recall mastery ladder: 'not_yet' → 'practicing' (with hints) →
-- 'checked' (passed an unassisted check) → 'verified' (still known on spaced delayed recall).
create table skill_states (
  child_id    uuid not null references children(id) on delete cascade,
  family_id   uuid not null references families(id) on delete cascade,
  skill_key   text not null references skills(key) on delete cascade,
  place       text not null default 'not_yet' check (place in ('not_yet', 'practicing', 'checked', 'verified')),
  p_known     numeric not null default 0.1 check (p_known between 0 and 1),
  attempts    int not null default 0,
  updated_at  timestamptz not null default now(),
  primary key (child_id, skill_key)
);

create table review_queue (
  id             uuid primary key default gen_random_uuid(),
  child_id       uuid not null references children(id) on delete cascade,
  family_id      uuid not null references families(id) on delete cascade,
  cartridge_id   text not null references cartridges(id),
  skill_key      text not null references skills(key),
  due_at         timestamptz not null,
  stability      numeric not null default 0,
  difficulty     numeric not null default 0,
  reps           int not null default 0,
  lapses         int not null default 0,
  check_payload  jsonb not null,
  last_review    timestamptz
);
create index on review_queue (child_id, due_at);

-- ===========================================================================
-- 9. Audit Log & Spend Circuit-Breaker Ledger
-- ===========================================================================

create table audit_log (
  id           uuid primary key default gen_random_uuid(),
  family_id    uuid not null references families(id) on delete cascade,
  guardian_id  uuid references guardians(id),
  action       text not null,
  target       jsonb,
  created_at   timestamptz not null default now()
);

create table spend_ledger (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid references families(id) on delete set null,
  device_id   uuid references devices(id) on delete set null,
  kind        text not null check (kind in ('stt_cloud', 'tts_generate', 'judge', 'tutor', 'gate')),
  provider    text not null,
  model       text not null,
  units       numeric not null,
  cost_usd    numeric not null check (cost_usd >= 0),
  created_at  timestamptz not null default now()
);
create index on spend_ledger (created_at desc);

-- ===========================================================================
-- 10. Row-Level Security on Every `public` Table
-- ===========================================================================
-- Every policy below is read-only (`for select`). No table has an insert, update or delete
-- policy: all writes go through the server's secret key (`service_role`, which bypasses RLS).

create or replace function current_family_id() returns uuid
language sql stable security definer set search_path = public as $$
  select family_id from guardians where auth_user_id = auth.uid() limit 1
$$;

-- 10a. The 15 per-family tables: a signed-in guardian reads only their own family's rows.
do $$
declare t text;
begin
  foreach t in array array[
    'families','guardians','children','devices','values_profiles','values_settings',
    'blackballs','family_cartridges','assignments','cartridge_states','sessions',
    'learning_events','skill_states','review_queue','audit_log'
  ] loop
    execute format('alter table %I enable row level security', t);
    if t = 'families' then
      execute 'create policy family_select on families for select using (id = current_family_id())';
    else
      execute format('create policy family_select on %I for select using (family_id = current_family_id())', t);
    end if;
  end loop;
end $$;

-- 10b. The 7 shared tables: the catalog shows only approved or reviewed rows, and the spend
-- ledger shows a family only its own lines (a line with no family is the server's alone).
alter table values_points    enable row level security;
alter table values_packs     enable row level security;
alter table skills           enable row level security;
alter table cartridges       enable row level security;
alter table content_items    enable row level security;
alter table curriculum_units enable row level security;
alter table spend_ledger     enable row level security;

create policy catalog_select on values_points    for select using (true);
create policy catalog_select on skills           for select using (true);
create policy catalog_select on values_packs     for select using (reviewed = true);
create policy catalog_select on cartridges       for select using (status = 'approved');
create policy catalog_select on content_items    for select using (approved = true);
create policy catalog_select on curriculum_units for select using (approved = true);
create policy family_select  on spend_ledger     for select
  using (family_id is not null and family_id = current_family_id());

-- 10c. Each monthly partition of learning_events is a `public` table in its own right, and the
-- parent's policy does not cover a partition that is queried directly. Enabling RLS on each with
-- no policy closes that side door; reads through `learning_events` still use the parent's policy.
do $$
declare part text;
begin
  for part in
    select c.relname
    from pg_inherits i
    join pg_class c on c.oid = i.inhrelid
    where i.inhparent = 'public.learning_events'::regclass
  loop
    execute format('alter table %I enable row level security', part);
  end loop;
end $$;

-- ===========================================================================
-- 11. Data API Grants (Which Roles May Reach a Table At All)
-- ===========================================================================
-- Supabase projects created after 30 May 2026 expose no `public` table through the Data API until
-- it is granted, so nothing is reachable without this section. Grants decide whether a role may
-- touch a table; row-level security (section 10) then decides which rows.
--   anon           nothing. A bare publishable key reaches no table.
--   authenticated  a signed-in guardian: read only, and only the rows RLS shows them.
--   service_role   the server (secret key): everything.
-- The revoke comes first so the result is the same whether or not a project has
-- "Automatically expose new tables" switched on. A table added by a later migration grants its
-- own access; the 13 partitions are granted to no one and are reached only through their parent.

grant usage on schema public to anon, authenticated, service_role;

revoke all on all tables in schema public from anon, authenticated, service_role;

grant select on
  families, guardians, children, devices, values_profiles, values_settings,
  blackballs, family_cartridges, assignments, cartridge_states, sessions,
  learning_events, skill_states, review_queue, audit_log,
  values_points, values_packs, skills, cartridges, content_items, curriculum_units, spend_ledger
to authenticated;

grant select, insert, update, delete on
  families, guardians, children, devices, values_profiles, values_settings,
  blackballs, family_cartridges, assignments, cartridge_states, sessions,
  learning_events, skill_states, review_queue, audit_log,
  values_points, values_packs, skills, cartridges, content_items, curriculum_units, spend_ledger
to service_role;

-- Policies call current_family_id() as the signed-in guardian. The trigger function is fired by
-- the table, never called by a client.
revoke execute on function current_family_id() from public, anon;
grant  execute on function current_family_id() to authenticated, service_role;
revoke execute on function enforce_curriculum_unit_skill_keys() from public, anon, authenticated;

-- ===========================================================================
-- 12. Self-Check: Refuse to Finish With an Unprotected Table
-- ===========================================================================
-- Fails the migration if any `public` table lacks row-level security, if `anon` holds any table
-- privilege, or if `authenticated` holds anything beyond select.
do $$
declare problem text;
begin
  select string_agg(c.relname, ', ' order by c.relname) into problem
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity;
  if problem is not null then
    raise exception 'Row-level security is not enabled on: %', problem;
  end if;

  select string_agg(c.relname, ', ' order by c.relname) into problem
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p')
    and (
      has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate, references, trigger')
      or has_table_privilege('authenticated', c.oid, 'insert, update, delete, truncate, references, trigger')
    );
  if problem is not null then
    raise exception 'A client role holds a table privilege it must not, on: %', problem;
  end if;
end $$;
