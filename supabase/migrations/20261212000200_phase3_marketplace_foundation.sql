create table if not exists public.service_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  icon text,
  image_url text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint service_categories_name_not_blank check (length(btrim(name)) > 0),
  constraint service_categories_slug_not_blank check (length(btrim(slug)) > 0)
);

alter table public.service_categories enable row level security;
grant select on public.service_categories to anon, authenticated;
grant insert, update, delete on public.service_categories to authenticated;
create policy "active service categories are public"
  on public.service_categories for select to anon, authenticated
  using (is_active or public.is_admin());
create policy "admins manage service categories"
  on public.service_categories for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

insert into public.service_categories(name, slug, description, icon, is_active, sort_order)
values
  ('Electrician','electrician','Electrical repairs, fitting and safety checks','sparkles',true,10),
  ('Plumber','plumber','Pipes, taps, drainage and bathroom repairs','wrench',true,20),
  ('Painter','painter','Interior, exterior and touch-up painting','paint',true,30),
  ('Carpenter','carpenter','Furniture repair, fitting and woodwork','briefcase',true,40),
  ('Rajmistri','rajmistri','Masonry, plastering and construction work','building',true,50),
  ('Construction','construction','Construction teams, contractors and estimates','hardhat',true,60),
  ('General Labour','labour','Loading, shifting and general site support','users',true,70),
  ('AC Repair','ac-repair','Air conditioner inspection and repair','snowflake',true,80),
  ('Appliance Repair','appliance-repair','Home appliance diagnosis and repair','wrench',true,90),
  ('Pandit Ji','pandit','Puja, rituals and traditional ceremonies','shield',true,100),
  ('Other Home Services','home-services','Additional household services','home',true,110)
on conflict (slug) do update set
  name=excluded.name,
  description=excluded.description,
  icon=excluded.icon,
  is_active=true,
  sort_order=excluded.sort_order,
  updated_at=now();

alter table public.services
  add column if not exists category_id uuid references public.service_categories(id) on delete restrict,
  add column if not exists pricing_type text not null default 'FIXED'
    check (pricing_type in ('FIXED','HOURLY','DAILY','PER_SQUARE_FOOT','PER_PROJECT','INSPECTION_REQUIRED','QUOTATION_REQUIRED')),
  add column if not exists unit text,
  add column if not exists estimated_duration_minutes integer
    check (estimated_duration_minutes is null or estimated_duration_minutes > 0),
  add column if not exists booking_available boolean not null default true,
  add column if not exists seo_title text,
  add column if not exists seo_description text;

create index if not exists services_category_active_idx
  on public.services(category_id, is_active, name);

alter table public.services enable row level security;

create table if not exists public.service_attributes (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  key text not null check (length(btrim(key)) between 1 and 80),
  label text not null,
  value_type text not null default 'TEXT'
    check (value_type in ('TEXT','NUMBER','BOOLEAN','SELECT','MULTI_SELECT')),
  options jsonb not null default '[]'::jsonb,
  is_required boolean not null default false,
  sort_order integer not null default 0,
  unique(service_id,key)
);

alter table public.service_attributes enable row level security;
grant select on public.service_attributes to anon, authenticated;
grant insert, update, delete on public.service_attributes to authenticated;
create policy "active service attributes public"
  on public.service_attributes for select to anon, authenticated
  using (exists(select 1 from public.services s where s.id=service_id and s.is_active));
create policy "admins manage service attributes"
  on public.service_attributes for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table if not exists public.service_pricing_rules (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  pricing_type text not null
    check (pricing_type in ('FIXED','HOURLY','DAILY','PER_SQUARE_FOOT','PER_PROJECT','INSPECTION_REQUIRED','QUOTATION_REQUIRED')),
  min_amount numeric(12,2) check (min_amount is null or min_amount >= 0),
  max_amount numeric(12,2) check (max_amount is null or max_amount >= 0),
  unit text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (max_amount is null or min_amount is null or max_amount >= min_amount)
);

alter table public.service_pricing_rules enable row level security;
grant select on public.service_pricing_rules to anon, authenticated;
grant insert, update, delete on public.service_pricing_rules to authenticated;
create policy "active pricing rules public"
  on public.service_pricing_rules for select to anon, authenticated
  using (is_active);
create policy "admins manage pricing rules"
  on public.service_pricing_rules for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table if not exists public.provider_services (
  provider_id uuid not null references public.profiles(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  is_primary boolean not null default false,
  experience_years integer check (experience_years is null or experience_years between 0 and 70),
  min_booking_amount numeric(12,2) check (min_booking_amount is null or min_booking_amount >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(provider_id,service_id)
);

create index if not exists provider_services_active_service_idx
  on public.provider_services(service_id, is_active)
  where is_active;

alter table public.provider_services enable row level security;
grant select on public.provider_services to anon, authenticated;
grant insert, update, delete on public.provider_services to authenticated;
create policy "approved provider services public"
  on public.provider_services for select to anon, authenticated
  using (
    is_active
    and exists (
      select 1 from public.vendor_profiles v
      where v.user_id=provider_id
        and v.verification_status='APPROVED'
        and v.is_available
    )
  );
create policy "provider manages own services"
  on public.provider_services for all to authenticated
  using (provider_id=(select auth.uid()) and exists (
    select 1 from public.vendor_profiles v
    where v.user_id=(select auth.uid()) and v.verification_status='APPROVED'
  ))
  with check (provider_id=(select auth.uid()) and exists (
    select 1 from public.vendor_profiles v
    where v.user_id=(select auth.uid()) and v.verification_status='APPROVED'
  ));

create table if not exists public.provider_service_areas (
  provider_id uuid not null references public.profiles(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  primary key(provider_id,location_id)
);

alter table public.provider_service_areas enable row level security;
grant select on public.provider_service_areas to anon, authenticated;
grant insert, update, delete on public.provider_service_areas to authenticated;
create policy "approved provider areas public"
  on public.provider_service_areas for select to anon, authenticated
  using (exists (
    select 1 from public.vendor_profiles v
    where v.user_id=provider_id
      and v.verification_status='APPROVED'
      and v.is_available
  ));
create policy "provider manages own service areas"
  on public.provider_service_areas for all to authenticated
  using (provider_id=(select auth.uid()))
  with check (provider_id=(select auth.uid()));

create table if not exists public.user_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null default 'Home',
  line1 text not null,
  line2 text,
  state_id uuid references public.locations(id) on delete restrict,
  district_id uuid references public.locations(id) on delete restrict,
  block_id uuid references public.locations(id) on delete restrict,
  panchayat_id uuid references public.locations(id) on delete restrict,
  village_id uuid references public.locations(id) on delete restrict,
  postal_code text,
  latitude double precision check (latitude is null or latitude between -90 and 90),
  longitude double precision check (longitude is null or longitude between -180 and 180),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists user_addresses_one_default_idx
  on public.user_addresses(user_id) where is_default;
create index if not exists user_addresses_user_idx
  on public.user_addresses(user_id, created_at desc);

alter table public.user_addresses enable row level security;
grant select, insert, update, delete on public.user_addresses to authenticated;
create policy "user addresses own access"
  on public.user_addresses for all to authenticated
  using (user_id=(select auth.uid()))
  with check (user_id=(select auth.uid()));

alter table public.vendor_applications
  add column if not exists application_status text not null default 'SUBMITTED'
    check (application_status in ('DRAFT','SUBMITTED','UNDER_REVIEW','DOCUMENTS_REQUIRED','APPROVED','REJECTED','SUSPENDED')),
  add column if not exists application_notes text,
  add column if not exists under_review_by uuid references public.profiles(id),
  add column if not exists under_review_at timestamptz;

create table if not exists public.provider_verification_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.vendor_applications(id) on delete cascade,
  provider_id uuid not null references public.profiles(id) on delete cascade,
  previous_status text,
  next_status text not null,
  reason text,
  reviewed_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

alter table public.provider_verification_history enable row level security;
grant select on public.provider_verification_history to authenticated;
create policy "provider or operations read verification history"
  on public.provider_verification_history for select to authenticated
  using (provider_id=(select auth.uid()) or public.is_staff_or_admin());

create table if not exists public.contractor_teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text,
  team_type text not null default 'SMALL_TEAM'
    check (team_type in ('INDIVIDUAL_CONTRACTOR','SMALL_TEAM','LARGE_TEAM','LABOUR_SUPPLIER','CONSTRUCTION_CONTRACTOR')),
  capacity integer not null default 1 check (capacity between 1 and 500),
  status text not null default 'ACTIVE' check (status in ('ACTIVE','INACTIVE','SUSPENDED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contractor_team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.contractor_teams(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  skills text[] not null default '{}',
  role text not null default 'MEMBER'
    check (role in ('LEADER','MEMBER')),
  status text not null default 'INVITED'
    check (status in ('INVITED','ACTIVE','REMOVED','DECLINED')),
  invited_by uuid not null references public.profiles(id),
  invited_at timestamptz not null default now(),
  responded_at timestamptz,
  unique(team_id,member_id)
);

alter table public.contractor_teams enable row level security;
alter table public.contractor_team_members enable row level security;
grant select, insert, update, delete on public.contractor_teams to authenticated;
grant select, insert, update on public.contractor_team_members to authenticated;

create policy "contractor team owner or active member read"
  on public.contractor_teams for select to authenticated
  using (
    owner_id=(select auth.uid())
    or public.is_staff_or_admin()
    or exists (
      select 1 from public.contractor_team_members m
      where m.team_id=id and m.member_id=(select auth.uid()) and m.status='ACTIVE'
    )
  );
create policy "contractor team owner manage"
  on public.contractor_teams for all to authenticated
  using (owner_id=(select auth.uid()))
  with check (owner_id=(select auth.uid()));

create policy "contractor team membership read"
  on public.contractor_team_members for select to authenticated
  using (
    member_id=(select auth.uid())
    or public.is_staff_or_admin()
    or exists (
      select 1 from public.contractor_teams t
      where t.id=team_id and t.owner_id=(select auth.uid())
    )
  );
create policy "contractor owner invite members"
  on public.contractor_team_members for insert to authenticated
  with check (
    invited_by=(select auth.uid())
    and exists (
      select 1 from public.contractor_teams t
      where t.id=team_id and t.owner_id=(select auth.uid())
    )
  );
create policy "contractor owner update membership"
  on public.contractor_team_members for update to authenticated
  using (
    exists (
      select 1 from public.contractor_teams t
      where t.id=team_id and t.owner_id=(select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.contractor_teams t
      where t.id=team_id and t.owner_id=(select auth.uid())
    )
  );

create or replace function public.respond_contractor_team_invitation(
  p_membership_id uuid,
  p_accept boolean
)
returns public.contractor_team_members
language plpgsql
security definer
set search_path=''
as $$
declare member public.contractor_team_members;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  update public.contractor_team_members m
  set status=case when p_accept then 'ACTIVE' else 'DECLINED' end,
      responded_at=now()
  where m.id=p_membership_id
    and m.member_id=(select auth.uid())
    and m.status='INVITED'
  returning m.* into member;
  if not found then raise exception 'Invitation not found or already resolved'; end if;
  return member;
end;
$$;
revoke all on function public.respond_contractor_team_invitation(uuid,boolean) from public,anon;
grant execute on function public.respond_contractor_team_invitation(uuid,boolean) to authenticated;

create or replace function public.transition_provider_application(
  p_application_id uuid,
  p_status text,
  p_reason text default null
)
returns public.vendor_applications
language plpgsql
security definer
set search_path=''
as $$
declare a public.vendor_applications;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;
  if p_status not in ('SUBMITTED','UNDER_REVIEW','DOCUMENTS_REQUIRED','APPROVED','REJECTED','SUSPENDED') then
    raise exception 'Invalid provider application status';
  end if;
  select * into a from public.vendor_applications where id=p_application_id for update;
  if not found then raise exception 'Application not found'; end if;

  insert into public.provider_verification_history(
    application_id,provider_id,previous_status,next_status,reason,reviewed_by
  ) values (
    a.id,a.user_id,a.application_status,p_status,p_reason,(select auth.uid())
  );

  update public.vendor_applications
  set application_status=p_status,
      application_notes=case when p_reason is not null then p_reason else application_notes end,
      under_review_by=case when p_status='UNDER_REVIEW' then (select auth.uid()) else under_review_by end,
      under_review_at=case when p_status='UNDER_REVIEW' then now() else under_review_at end,
      updated_at=now()
  where id=p_application_id
  returning * into a;

  if p_status in ('APPROVED','REJECTED','SUSPENDED') then
    perform public.review_vendor_application(p_application_id,p_status::public.vendor_status,p_reason);
    select * into a from public.vendor_applications where id=p_application_id;
  end if;
  return a;
end;
$$;
revoke all on function public.transition_provider_application(uuid,text,text) from public,anon;
grant execute on function public.transition_provider_application(uuid,text,text) to authenticated;

create or replace function public.search_available_workers(
  p_service_query text default null,
  p_district text default null,
  p_location_id uuid default null,
  p_block text default null,
  p_panchayat text default null,
  p_village text default null,
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_max_distance_km numeric default 50
)
returns table (
  user_id uuid,
  business_name text,
  vendor_type text,
  description text,
  address text,
  city text,
  state text,
  pincode text,
  service_area text,
  account_type text,
  team_size integer,
  district text,
  block text,
  panchayat text,
  village text,
  ward text,
  distance_km numeric
)
language plpgsql
stable
security definer
set search_path=''
as $$
declare
  service_key text := lower(regexp_replace(btrim(coalesce(p_service_query,'')), '[^a-zA-Z0-9]+','_','g'));
begin
  service_key := regexp_replace(service_key,'_service$','');
  if (p_latitude is null) <> (p_longitude is null) then
    raise exception 'Both location coordinates are required';
  end if;
  if p_latitude is not null and (p_latitude not between -90 and 90 or p_longitude not between -180 and 180) then
    raise exception 'Invalid location coordinates';
  end if;
  if p_max_distance_km is null or p_max_distance_km < 1 or p_max_distance_km > 100 then
    raise exception 'Search radius must be between 1 and 100 km';
  end if;
  if service_key in ('pandit_ji','priest','astrologer') then service_key := 'pandit'; end if;

  return query
  select
    v.user_id,v.business_name,v.vendor_type,v.description,v.address,
    v.city,v.state,v.pincode,v.service_area,v.account_type,v.team_size,
    v.district,v.block,v.panchayat,v.village,v.ward,
    case
      when p_latitude is null then null::numeric
      else public._distance_km(p_latitude,p_longitude,loc.latitude,loc.longitude)
    end
  from public.vendor_profiles v
  join public.profiles p on p.id=v.user_id
  left join public.provider_service_locations loc on loc.provider_id=v.user_id
  where v.verification_status='APPROVED'
    and v.is_available
    and p.role in ('VENDOR','PANDIT')
    and (
      nullif(btrim(coalesce(p_service_query,'')),'') is null
      or lower(regexp_replace(v.vendor_type,'[^a-zA-Z0-9]+','_','g'))=service_key
      or position(lower(btrim(p_service_query)) in lower(concat_ws(' ',v.business_name,v.vendor_type,v.description,v.service_area)))>0
      or exists (
        select 1
        from public.provider_services ps
        join public.services s on s.id=ps.service_id
        join public.service_categories c on c.id=s.category_id
        where ps.provider_id=v.user_id
          and ps.is_active
          and s.is_active
          and s.booking_available
          and (
            lower(regexp_replace(c.slug,'[^a-zA-Z0-9]+','_','g'))=service_key
            or lower(regexp_replace(s.slug,'[^a-zA-Z0-9]+','_','g'))=service_key
            or position(lower(btrim(p_service_query)) in lower(concat_ws(' ',c.name,s.name,s.description)))>0
          )
      )
    )
    and (
      p_location_id is null
      or v.location_id=p_location_id
      or exists(
        select 1 from public.provider_service_areas psa
        where psa.provider_id=v.user_id and psa.location_id=p_location_id
      )
    )
    and (
      nullif(btrim(coalesce(p_district,'')),'') is null
      or (p_location_id is not null and v.location_id=p_location_id)
      or (
        (p_location_id is null or v.location_id is null)
        and lower(btrim(v.district))=lower(btrim(p_district))
      )
    )
    and (nullif(btrim(coalesce(p_block,'')),'') is null or lower(btrim(v.block))=lower(btrim(p_block)))
    and (nullif(btrim(coalesce(p_panchayat,'')),'') is null or lower(btrim(v.panchayat))=lower(btrim(p_panchayat)))
    and (nullif(btrim(coalesce(p_village,'')),'') is null or lower(btrim(v.village))=lower(btrim(p_village)))
    and (
      p_latitude is null
      or (
        loc.latitude is not null
        and loc.longitude is not null
        and v.service_radius is not null
        and public._distance_km(p_latitude,p_longitude,loc.latitude,loc.longitude)<=v.service_radius
        and public._distance_km(p_latitude,p_longitude,loc.latitude,loc.longitude)<=p_max_distance_km
      )
    )
  order by
    case when p_latitude is not null then public._distance_km(p_latitude,p_longitude,loc.latitude,loc.longitude) end nulls last,
    v.team_size desc,
    v.business_name
  limit 100;
end;
$$;

revoke all on function public.search_available_workers(text,text,uuid,text,text,text,double precision,double precision,numeric) from public;
grant execute on function public.search_available_workers(text,text,uuid,text,text,text,double precision,double precision,numeric) to anon,authenticated;
