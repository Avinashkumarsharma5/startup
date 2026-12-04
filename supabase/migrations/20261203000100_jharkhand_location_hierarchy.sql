create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.locations(id) on delete restrict,
  code text not null unique,
  slug text not null unique,
  name text not null,
  level text not null check (level in ('STATE','DISTRICT','BLOCK','PANCHAYAT','VILLAGE')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint locations_name_not_blank check (length(btrim(name)) > 0),
  constraint locations_code_not_blank check (length(btrim(code)) > 0),
  constraint locations_slug_not_blank check (length(btrim(slug)) > 0)
);

create unique index if not exists locations_sibling_name_uidx
  on public.locations (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(btrim(name)));

create index if not exists locations_parent_level_sort_idx
  on public.locations (parent_id, level, sort_order, name);

create index if not exists locations_active_level_idx
  on public.locations (level, is_active, sort_order);

alter table public.locations enable row level security;

grant select on public.locations to anon, authenticated;
grant insert, update on public.locations to authenticated;

drop policy if exists "active locations are publicly readable" on public.locations;
create policy "active locations are publicly readable"
  on public.locations
  for select
  to anon, authenticated
  using (is_active);

drop policy if exists "admins read all locations" on public.locations;
create policy "admins read all locations"
  on public.locations
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "admins insert locations" on public.locations;
create policy "admins insert locations"
  on public.locations
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "admins update locations" on public.locations;
create policy "admins update locations"
  on public.locations
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create or replace function public.validate_location_hierarchy()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  parent_level text;
  expected_parent_level text;
begin
  if new.level = 'STATE' then
    if new.parent_id is not null then
      raise exception 'A state location cannot have a parent';
    end if;
  else
    if new.parent_id is null then
      raise exception '% locations require a parent', new.level;
    end if;

    select l.level
      into parent_level
      from public.locations l
      where l.id = new.parent_id
        and l.is_active;

    if not found then
      raise exception 'Parent location does not exist or is inactive';
    end if;

    expected_parent_level := case new.level
      when 'DISTRICT' then 'STATE'
      when 'BLOCK' then 'DISTRICT'
      when 'PANCHAYAT' then 'BLOCK'
      when 'VILLAGE' then 'PANCHAYAT'
    end;

    if parent_level is distinct from expected_parent_level then
      raise exception '% locations must be children of % locations', new.level, expected_parent_level;
    end if;
  end if;

  if tg_op = 'UPDATE' and not new.is_active and old.is_active then
    if exists (
      select 1
      from public.locations child
      where child.parent_id = old.id
        and child.is_active
    ) then
      raise exception 'Deactivate active child locations before deactivating this location';
    end if;

    if exists (select 1 from public.vendor_applications a where a.location_id = old.id)
       or exists (select 1 from public.vendor_profiles v where v.location_id = old.id)
       or exists (select 1 from public.bookings b where b.location_id = old.id) then
      raise exception 'A location referenced by an application, provider, or booking cannot be deactivated';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.validate_location_hierarchy() from public, anon, authenticated;

drop trigger if exists locations_validate_hierarchy on public.locations;
create trigger locations_validate_hierarchy
  before insert or update
  on public.locations
  for each row
  execute function public.validate_location_hierarchy();

create or replace function public.validate_active_location_reference()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  location_level text;
begin
  if new.location_id is not null then
    select l.level
      into location_level
      from public.locations l
      where l.id = new.location_id
        and l.is_active;

    if not found or location_level <> 'DISTRICT' then
      raise exception 'Location must be an active district';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.validate_active_location_reference() from public, anon, authenticated;

alter table public.vendor_applications
  add column if not exists location_id uuid references public.locations(id) on delete restrict;

alter table public.vendor_profiles
  add column if not exists location_id uuid references public.locations(id) on delete restrict;

alter table public.bookings
  add column if not exists location_id uuid references public.locations(id) on delete restrict;

drop trigger if exists vendor_applications_validate_location on public.vendor_applications;
create trigger vendor_applications_validate_location
  before insert or update of location_id on public.vendor_applications
  for each row
  execute function public.validate_active_location_reference();

drop trigger if exists vendor_profiles_validate_location on public.vendor_profiles;
create trigger vendor_profiles_validate_location
  before insert or update of location_id on public.vendor_profiles
  for each row
  execute function public.validate_active_location_reference();

drop trigger if exists bookings_validate_location on public.bookings;
create trigger bookings_validate_location
  before insert or update of location_id on public.bookings
  for each row
  execute function public.validate_active_location_reference();

create index if not exists vendor_applications_location_idx
  on public.vendor_applications (location_id)
  where location_id is not null;

create index if not exists vendor_profiles_location_idx
  on public.vendor_profiles (location_id)
  where location_id is not null;

create index if not exists bookings_location_idx
  on public.bookings (location_id)
  where location_id is not null;

create or replace function public.review_vendor_application(
  p_application_id uuid,
  p_status public.vendor_status,
  p_rejection_reason text default null
)
returns public.vendor_applications
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.vendor_applications;
  reviewer uuid := (select auth.uid());
begin
  if reviewer is null or not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;
  if p_status not in ('APPROVED','REJECTED','SUSPENDED') then
    raise exception 'Invalid review status';
  end if;

  update public.vendor_applications
    set status = p_status,
        rejection_reason = case when p_status = 'REJECTED' then p_rejection_reason else null end,
        reviewed_at = now(),
        reviewed_by = reviewer,
        updated_at = now()
    where id = p_application_id
    returning * into a;
  if not found then
    raise exception 'Application not found';
  end if;

  update public.profiles
    set role = case
      when p_status = 'APPROVED' and lower(a.vendor_type) = 'pandit' then 'PANDIT'::public.app_role
      when p_status = 'APPROVED' then 'VENDOR'::public.app_role
      when p_status = 'SUSPENDED' then role
      else 'CUSTOMER'::public.app_role
    end,
    updated_at = now()
    where id = a.user_id;

  if p_status = 'APPROVED' then
    insert into public.vendor_profiles(
      user_id, vendor_type, business_name, description, phone, email, address, city, state, pincode,
      location_id, verification_status, account_type, team_size, team_members, service_area, is_available,
      district, block, panchayat, village, ward, full_address
    )
    values (
      a.user_id, a.vendor_type, a.business_name, a.experience, a.phone, a.email, a.address, a.city, a.state, a.pincode,
      a.location_id, 'APPROVED', coalesce(a.account_type, 'INDIVIDUAL'), coalesce(a.team_size, 1),
      coalesce(a.team_members, '{}'::text[]), a.service_area, coalesce(a.is_available, true),
      a.district, a.block, a.panchayat, a.village, a.ward, a.full_address
    )
    on conflict (user_id) do update set
      vendor_type = excluded.vendor_type,
      business_name = excluded.business_name,
      description = excluded.description,
      phone = excluded.phone,
      email = excluded.email,
      address = excluded.address,
      city = excluded.city,
      state = excluded.state,
      pincode = excluded.pincode,
      location_id = excluded.location_id,
      verification_status = 'APPROVED',
      account_type = excluded.account_type,
      team_size = excluded.team_size,
      team_members = excluded.team_members,
      service_area = excluded.service_area,
      is_available = excluded.is_available,
      district = excluded.district,
      block = excluded.block,
      panchayat = excluded.panchayat,
      village = excluded.village,
      ward = excluded.ward,
      full_address = excluded.full_address,
      updated_at = now();
  else
    update public.vendor_profiles
      set verification_status = p_status, updated_at = now()
      where user_id = a.user_id;
  end if;

  return a;
end;
$$;

revoke all on function public.review_vendor_application(uuid, public.vendor_status, text) from public;
grant execute on function public.review_vendor_application(uuid, public.vendor_status, text) to authenticated;

insert into public.locations (code, slug, name, level, sort_order)
values ('IN-JH', 'jharkhand', 'Jharkhand', 'STATE', 1)
on conflict (code) do nothing;

-- Only verified state and district names are seeded here. Import lower-level
-- administrative units from an authoritative source before enabling those
-- choices in customer/provider forms; do not infer them from free-text data.
insert into public.locations (parent_id, code, slug, name, level, sort_order)
select state.id, district.code, district.slug, district.name, 'DISTRICT', district.sort_order
from public.locations state
cross join (
  values
    ('IN-JH-BOK', 'bokaro', 'Bokaro', 1),
    ('IN-JH-CHAT', 'chatra', 'Chatra', 2),
    ('IN-JH-DEO', 'deoghar', 'Deoghar', 3),
    ('IN-JH-DHAN', 'dhanbad', 'Dhanbad', 4),
    ('IN-JH-DUM', 'dumka', 'Dumka', 5),
    ('IN-JH-E-SINGH', 'east-singhbhum', 'East Singhbhum', 6),
    ('IN-JH-GAR', 'garhwa', 'Garhwa', 7),
    ('IN-JH-GIR', 'giridih', 'Giridih', 8),
    ('IN-JH-GOD', 'godda', 'Godda', 9),
    ('IN-JH-GUM', 'gumla', 'Gumla', 10),
    ('IN-JH-HAZ', 'hazaribagh', 'Hazaribagh', 11),
    ('IN-JH-JAM', 'jamtara', 'Jamtara', 12),
    ('IN-JH-KHU', 'khunti', 'Khunti', 13),
    ('IN-JH-KOD', 'koderma', 'Koderma', 14),
    ('IN-JH-LAT', 'latehar', 'Latehar', 15),
    ('IN-JH-LOH', 'lohardaga', 'Lohardaga', 16),
    ('IN-JH-PAK', 'pakur', 'Pakur', 17),
    ('IN-JH-PAL', 'palamu', 'Palamu', 18),
    ('IN-JH-RAM', 'ramgarh', 'Ramgarh', 19),
    ('IN-JH-RAN', 'ranchi', 'Ranchi', 20),
    ('IN-JH-SAH', 'sahibganj', 'Sahibganj', 21),
    ('IN-JH-S-KH', 'seraikela-kharsawan', 'Seraikela-Kharsawan', 22),
    ('IN-JH-SIM', 'simdega', 'Simdega', 23),
    ('IN-JH-W-SINGH', 'west-singhbhum', 'West Singhbhum', 24)
) as district(code, slug, name, sort_order)
where state.code = 'IN-JH'
  and state.level = 'STATE'
on conflict (code) do nothing;
