-- SP Consultancy Lead Desk schema
-- Safe to run on a fresh project. It also adds the newer monitoring fields
-- to the monitor_sources table from the earlier SP Consultancy starter.

create extension if not exists pgcrypto;

create table if not exists public.lead_profiles (
  id uuid primary key default gen_random_uuid(),
  display_name text not null default 'Public opportunity',
  headline text not null,
  organization text,
  category text not null default 'other' check (category in ('insurance_career','remote_work','health_insurance','insurance_comparison','other')),
  platform text not null default 'Other',
  source_url text unique,
  excerpt text,
  location text default 'India',
  status text not null default 'new' check (status in ('new','reviewing','relevant','contacted','not_relevant')),
  relevance_score integer not null default 50 check (relevance_score between 0 and 100),
  is_saved boolean not null default false,
  is_watched boolean not null default false,
  follow_up_date date,
  notes text,
  contact_permission boolean not null default false,
  source_published_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.monitor_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  platform text not null default 'RSS',
  feed_url text not null unique,
  is_active boolean not null default true,
  category text not null default 'other' check (category in ('insurance_career','remote_work','health_insurance','insurance_comparison','other')),
  scan_interval_minutes integer not null default 15 check (scan_interval_minutes between 5 and 1440),
  last_scanned_at timestamptz,
  last_error text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Upgrade the original starter monitor_sources table if it already exists.
alter table public.monitor_sources add column if not exists is_active boolean not null default true;
alter table public.monitor_sources add column if not exists category text not null default 'other';
alter table public.monitor_sources add column if not exists scan_interval_minutes integer not null default 15;
alter table public.monitor_sources add column if not exists last_scanned_at timestamptz;
alter table public.monitor_sources add column if not exists last_error text;
alter table public.monitor_sources add column if not exists created_by uuid references auth.users(id) on delete set null;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'monitor_sources' and column_name = 'enabled'
  ) then
    execute 'update public.monitor_sources set is_active = enabled where is_active is distinct from enabled';
  end if;
end $$;

create index if not exists lead_profiles_created_at_idx on public.lead_profiles (created_at desc);
create index if not exists lead_profiles_status_idx on public.lead_profiles (status);
create index if not exists lead_profiles_category_idx on public.lead_profiles (category);
create index if not exists lead_profiles_saved_idx on public.lead_profiles (is_saved) where is_saved = true;
create index if not exists monitor_sources_active_idx on public.monitor_sources (is_active);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists lead_profiles_set_updated_at on public.lead_profiles;
create trigger lead_profiles_set_updated_at
before update on public.lead_profiles
for each row execute function public.set_updated_at();

alter table public.lead_profiles enable row level security;
alter table public.monitor_sources enable row level security;

grant select, insert, update, delete on public.lead_profiles to authenticated;
grant select, insert, update, delete on public.monitor_sources to authenticated;

drop policy if exists "Team members can read lead profiles" on public.lead_profiles;
create policy "Team members can read lead profiles" on public.lead_profiles
for select to authenticated using (auth.uid() is not null);

drop policy if exists "Team members can add lead profiles" on public.lead_profiles;
create policy "Team members can add lead profiles" on public.lead_profiles
for insert to authenticated with check (auth.uid() is not null);

drop policy if exists "Team members can update lead profiles" on public.lead_profiles;
create policy "Team members can update lead profiles" on public.lead_profiles
for update to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);

drop policy if exists "Team members can delete lead profiles" on public.lead_profiles;
create policy "Team members can delete lead profiles" on public.lead_profiles
for delete to authenticated using (auth.uid() is not null);

drop policy if exists "Team members can read monitor sources" on public.monitor_sources;
create policy "Team members can read monitor sources" on public.monitor_sources
for select to authenticated using (auth.uid() is not null);

drop policy if exists "Team members can add monitor sources" on public.monitor_sources;
create policy "Team members can add monitor sources" on public.monitor_sources
for insert to authenticated with check (auth.uid() is not null);

drop policy if exists "Team members can update monitor sources" on public.monitor_sources;
create policy "Team members can update monitor sources" on public.monitor_sources
for update to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);

drop policy if exists "Team members can delete monitor sources" on public.monitor_sources;
create policy "Team members can delete monitor sources" on public.monitor_sources
for delete to authenticated using (auth.uid() is not null);

-- Do not enable public / anonymous access. Create team accounts in Supabase Auth.
-- The RSS scan API uses the server-only service role key and is separately protected.
