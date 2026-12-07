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

create table skills (
  key                       text primary key,
  domain                    text not null,
  title                     text not null,
  summary                   text,
  search_terms              text[] not null default '{}',
  grade_band                text,
  prerequisites             text[] not null default '{}',
  recommended_cartridge_id  text,
  created_at                timestamptz not null default now()
);

create table cartridges (
  id            text primary key,
  version       text not null,
  title         text not null,
  summary       text not null,
  status        text not null default 'dev_only' check (status in ('dev_only', 'approved')),
  min_age       int not null default 6,
  max_age       int not null default 14,
  skill_keys    text[] not null check (cardinality(skill_keys) >= 1),
  capabilities  text[] not null default '{}',
  schemas       jsonb not null default '{}'::jsonb,
  bundle_hash   text,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);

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

create table curriculum_units (
  id                uuid primary key default gen_random_uuid(),
  cartridge_id      text not null references cartridges(id) on delete cascade,
  skill_keys        text[] not null check (cardinality(skill_keys) >= 1),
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

create table learning_events (
  id              uuid not null default gen_random_uuid(),
  family_id       uuid not null references families(id) on delete cascade,
  child_id        uuid not null references children(id) on delete cascade,
  session_id      uuid not null references sessions(id) on delete cascade,
  cartridge_id    text not null references cartridges(id),
  assignment_id   uuid references assignments(id),
  skill_keys      text[] not null default '{}',
  mode            text not null check (mode in ('teach', 'check', 'practice')),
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

create table learning_events_2026_12 partition of learning_events
  for values from ('2026-12-01') to ('2027-01-01');
create table learning_events_2027_01 partition of learning_events
  for values from ('2027-01-01') to ('2027-02-01');

create index on learning_events (child_id, created_at desc);
create index on learning_events (cartridge_id, outcome);

-- ===========================================================================
-- 8. Fixed Cartridge Contract — Point 6: Skill Mastery & Delayed Recall Queue
-- ===========================================================================

create table skill_states (
  child_id    uuid not null references children(id) on delete cascade,
  family_id   uuid not null references families(id) on delete cascade,
  skill_key   text not null references skills(key) on delete cascade,
  place       text not null default 'not_yet' check (place in ('not_yet', 'working', 'done')),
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
-- 10. Row-Level Security (Strict Per-Family Isolation)
-- ===========================================================================

create or replace function current_family_id() returns uuid
language sql stable security definer set search_path = public as $$
  select family_id from guardians where auth_user_id = auth.uid() limit 1
$$;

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
