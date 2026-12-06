alter table public.vendor_applications
  add column if not exists service_radius numeric(8,2);

alter table public.vendor_applications
  add constraint vendor_applications_service_radius_km_check
  check (service_radius is null or service_radius between 1 and 500) not valid;

alter table public.bookings
  add constraint bookings_valid_coordinates_check
  check (
    (latitude is null and longitude is null)
    or (
      latitude between -90 and 90
      and longitude between -180 and 180
    )
  ) not valid;

alter table public.vendor_profiles
  add constraint vendor_profiles_valid_coordinates_check
  check (
    (latitude is null and longitude is null)
    or (
      latitude between -90 and 90
      and longitude between -180 and 180
    )
  ) not valid;

alter table public.vendor_applications
  add constraint vendor_applications_valid_coordinates_check
  check (
    (latitude is null and longitude is null)
    or (
      latitude between -90 and 90
      and longitude between -180 and 180
    )
  ) not valid;

create index if not exists vendor_profiles_service_type_available_idx
  on public.vendor_profiles (lower(vendor_type), is_available)
  where verification_status = 'APPROVED';

create table if not exists public.provider_service_locations (
  provider_id uuid primary key references public.profiles(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  updated_at timestamptz not null default now()
);

alter table public.provider_service_locations enable row level security;
revoke all on public.provider_service_locations from public, anon, authenticated;

insert into public.provider_service_locations (provider_id, latitude, longitude)
select user_id, latitude, longitude
from public.vendor_profiles
where latitude between -90 and 90
  and longitude between -180 and 180
on conflict (provider_id) do nothing;

update public.vendor_profiles
  set latitude = null, longitude = null
  where latitude is not null or longitude is not null;

create index if not exists provider_service_locations_coordinates_idx
  on public.provider_service_locations (latitude, longitude);

create table if not exists public.booking_assignment_attempts (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  provider_id uuid not null references public.profiles(id) on delete restrict,
  assigned_by uuid references public.profiles(id) on delete set null,
  assignment_source text not null check (assignment_source in ('ADMIN','AUTO','LEGACY')),
  status text not null default 'ASSIGNED'
    check (status in ('ASSIGNED','ACCEPTED','REJECTED','REASSIGNED','COMPLETED','CANCELLED')),
  assigned_at timestamptz not null default now(),
  responded_at timestamptz
);

create index if not exists booking_assignment_attempts_booking_idx
  on public.booking_assignment_attempts (booking_id, assigned_at desc);

create index if not exists booking_assignment_attempts_provider_idx
  on public.booking_assignment_attempts (provider_id, assigned_at desc);

alter table public.booking_assignment_attempts enable row level security;
revoke all on public.booking_assignment_attempts from anon, authenticated;
grant select on public.booking_assignment_attempts to authenticated;

drop policy if exists "assignment parties or operations read" on public.booking_assignment_attempts;
create policy "assignment parties or operations read"
  on public.booking_assignment_attempts
  for select
  to authenticated
  using (
    provider_id = (select auth.uid())
    or public.is_staff_or_admin()
    or exists (
      select 1
      from public.bookings b
      where b.id = booking_id
        and b.customer_id = (select auth.uid())
    )
  );

insert into public.booking_assignment_attempts (
  booking_id, provider_id, assignment_source, status, assigned_at, responded_at
)
select
  b.id,
  b.provider_id,
  'LEGACY',
  case
    when b.booking_status = 'ASSIGNED' then 'ASSIGNED'
    when b.booking_status = 'ACCEPTED' then 'ACCEPTED'
    when b.booking_status in ('COMPLETED','IN_PROGRESS','ARRIVED','ON_THE_WAY') then 'ACCEPTED'
    when b.booking_status = 'CANCELLED' then 'CANCELLED'
    when b.booking_status = 'REJECTED' then 'REJECTED'
    else 'ASSIGNED'
  end,
  coalesce(b.updated_at, b.created_at),
  case when b.booking_status = 'ASSIGNED' then null else coalesce(b.updated_at, b.created_at) end
from public.bookings b
where b.provider_id is not null;

create or replace function public._distance_km(
  p_latitude_a double precision,
  p_longitude_a double precision,
  p_latitude_b double precision,
  p_longitude_b double precision
)
returns numeric
language sql
immutable
strict
set search_path = ''
as $$
  select (
    6371.0088 * 2 * asin(sqrt(least(1::double precision, greatest(0::double precision,
      power(sin(radians(p_latitude_b - p_latitude_a) / 2), 2)
      + cos(radians(p_latitude_a)) * cos(radians(p_latitude_b))
      * power(sin(radians(p_longitude_b - p_longitude_a) / 2), 2)
    ))))
  )::numeric
$$;

revoke all on function public._distance_km(double precision, double precision, double precision, double precision)
  from public, anon, authenticated;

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
set search_path = ''
as $$
declare
  service_key text := lower(regexp_replace(btrim(coalesce(p_service_query, '')), '[^a-zA-Z0-9]+', '_', 'g'));
begin
  service_key := regexp_replace(service_key, '_service$', '');
  if (p_latitude is null) <> (p_longitude is null) then
    raise exception 'Both location coordinates are required';
  end if;
  if p_latitude is not null and (p_latitude not between -90 and 90 or p_longitude not between -180 and 180) then
    raise exception 'Invalid location coordinates';
  end if;
  if p_max_distance_km is null or p_max_distance_km < 1 or p_max_distance_km > 100 then
    raise exception 'Search radius must be between 1 and 100 km';
  end if;

  if service_key in ('pandit_ji','priest','astrologer') then
    service_key := 'pandit';
  end if;

  return query
    select
      v.user_id, v.business_name, v.vendor_type, v.description, v.address,
      v.city, v.state, v.pincode, v.service_area, v.account_type, v.team_size,
      v.district, v.block, v.panchayat, v.village, v.ward,
      case
        when p_latitude is null then null::numeric
        else public._distance_km(p_latitude, p_longitude, loc.latitude, loc.longitude)
      end
    from public.vendor_profiles v
    join public.profiles p on p.id = v.user_id
    left join public.provider_service_locations loc on loc.provider_id = v.user_id
    where v.verification_status = 'APPROVED'
      and v.is_available
      and p.role in ('VENDOR','PANDIT')
      and (
        nullif(btrim(coalesce(p_service_query, '')), '') is null
        or lower(regexp_replace(v.vendor_type, '[^a-zA-Z0-9]+', '_', 'g')) = service_key
        or position(lower(btrim(p_service_query)) in lower(concat_ws(' ', v.business_name, v.vendor_type, v.description, v.service_area))) > 0
      )
      and (
        nullif(btrim(coalesce(p_district, '')), '') is null
        or (p_location_id is not null and v.location_id = p_location_id)
        or (
          (p_location_id is null or v.location_id is null)
          and lower(btrim(v.district)) = lower(btrim(p_district))
        )
      )
      and (nullif(btrim(coalesce(p_block, '')), '') is null or lower(btrim(v.block)) = lower(btrim(p_block)))
      and (nullif(btrim(coalesce(p_panchayat, '')), '') is null or lower(btrim(v.panchayat)) = lower(btrim(p_panchayat)))
      and (nullif(btrim(coalesce(p_village, '')), '') is null or lower(btrim(v.village)) = lower(btrim(p_village)))
      and (
        p_latitude is null
        or (
          loc.latitude is not null
          and loc.longitude is not null
          and v.service_radius is not null
          and public._distance_km(p_latitude, p_longitude, loc.latitude, loc.longitude) <= v.service_radius
          and public._distance_km(p_latitude, p_longitude, loc.latitude, loc.longitude) <= p_max_distance_km
        )
      )
    order by
      case when p_latitude is not null then public._distance_km(p_latitude, p_longitude, loc.latitude, loc.longitude) end nulls last,
      v.team_size desc,
      v.business_name
    limit 100;
end;
$$;

revoke all on function public.search_available_workers(text, text, uuid, text, text, text, double precision, double precision, numeric)
  from public;
grant execute on function public.search_available_workers(text, text, uuid, text, text, text, double precision, double precision, numeric)
  to anon, authenticated;

create or replace function public._matching_booking_workers(p_booking_id uuid)
returns table (
  user_id uuid,
  business_name text,
  vendor_type text,
  team_size integer,
  distance_km numeric,
  preferred_match boolean,
  district_match boolean,
  block_match boolean,
  panchayat_match boolean,
  village_match boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  service_key text;
begin
  select * into b from public.bookings where id = p_booking_id;
  if not found then
    raise exception 'Booking not found';
  end if;

  service_key := lower(regexp_replace(b.booking_type, '[^a-zA-Z0-9]+', '_', 'g'));
  service_key := regexp_replace(service_key, '_service$', '');
  if service_key in ('pandit_ji','priest','astrologer') then
    service_key := 'pandit';
  end if;

  return query
    select
      v.user_id,
      v.business_name,
      v.vendor_type,
      v.team_size,
      case
        when b.latitude is null then null::numeric
        else public._distance_km(b.latitude, b.longitude, loc.latitude, loc.longitude)
      end,
      (b.preferred_worker_id = v.user_id),
      (b.location_id is not null and v.location_id = b.location_id)
        or ((b.location_id is null or v.location_id is null) and nullif(btrim(coalesce(b.district, '')), '') is not null and lower(btrim(v.district)) = lower(btrim(b.district))),
      (nullif(btrim(coalesce(b.block, '')), '') is not null and lower(btrim(v.block)) = lower(btrim(b.block))),
      (nullif(btrim(coalesce(b.panchayat, '')), '') is not null and lower(btrim(v.panchayat)) = lower(btrim(b.panchayat))),
      (nullif(btrim(coalesce(b.village, '')), '') is not null and lower(btrim(v.village)) = lower(btrim(b.village)))
    from public.vendor_profiles v
    join public.profiles p on p.id = v.user_id
    left join public.provider_service_locations loc on loc.provider_id = v.user_id
    where v.verification_status = 'APPROVED'
      and v.is_available
      and p.role in ('VENDOR','PANDIT')
      and (
        b.preferred_worker_id = v.user_id
        or lower(regexp_replace(v.vendor_type, '[^a-zA-Z0-9]+', '_', 'g')) = service_key
      )
      and (
        (b.location_id is null and nullif(btrim(coalesce(b.district, '')), '') is null)
        or v.location_id = b.location_id
        or (
          (b.location_id is null or v.location_id is null)
          and nullif(btrim(coalesce(b.district, '')), '') is not null
          and lower(btrim(v.district)) = lower(btrim(b.district))
        )
      )
      and (nullif(btrim(coalesce(b.block, '')), '') is null or lower(btrim(v.block)) = lower(btrim(b.block)))
      and (nullif(btrim(coalesce(b.panchayat, '')), '') is null or lower(btrim(v.panchayat)) = lower(btrim(b.panchayat)))
      and (nullif(btrim(coalesce(b.village, '')), '') is null or lower(btrim(v.village)) = lower(btrim(b.village)))
      and (
        b.latitude is null
        or (
          b.longitude is not null
          and loc.latitude is not null
          and loc.longitude is not null
          and v.service_radius is not null
          and public._distance_km(b.latitude, b.longitude, loc.latitude, loc.longitude) <= v.service_radius
        )
      )
    order by
      (b.preferred_worker_id = v.user_id) desc,
      ((b.location_id is not null and v.location_id = b.location_id)
        or ((b.location_id is null or v.location_id is null) and nullif(btrim(coalesce(b.district, '')), '') is not null and lower(btrim(v.district)) = lower(btrim(b.district)))) desc,
      (nullif(btrim(coalesce(b.block, '')), '') is not null and lower(btrim(v.block)) = lower(btrim(b.block))) desc,
      (nullif(btrim(coalesce(b.panchayat, '')), '') is not null and lower(btrim(v.panchayat)) = lower(btrim(b.panchayat))) desc,
      (nullif(btrim(coalesce(b.village, '')), '') is not null and lower(btrim(v.village)) = lower(btrim(b.village))) desc,
      public._distance_km(b.latitude, b.longitude, loc.latitude, loc.longitude) nulls last,
      v.team_size desc,
      v.business_name;
end;
$$;

revoke all on function public._matching_booking_workers(uuid) from public, anon, authenticated;

drop function if exists public.match_booking_workers(uuid);
create function public.match_booking_workers(p_booking_id uuid)
returns table (
  user_id uuid,
  business_name text,
  vendor_type text,
  team_size integer,
  distance_km numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not public.is_staff_or_admin() then
    raise exception 'Operations access required';
  end if;

  return query
    select m.user_id, m.business_name, m.vendor_type, m.team_size, m.distance_km
    from public._matching_booking_workers(p_booking_id) m
    where not exists (
      select 1 from public.bookings current_booking
      where current_booking.id = p_booking_id and current_booking.provider_id = m.user_id
    )
      and not exists (
      select 1
      from public.booking_assignment_attempts a
      where a.booking_id = p_booking_id
        and a.provider_id = m.user_id
        and a.status in ('REJECTED','REASSIGNED','CANCELLED','COMPLETED')
    )
    order by
      m.preferred_match desc,
      m.district_match desc,
      m.block_match desc,
      m.panchayat_match desc,
      m.village_match desc,
      m.distance_km nulls last,
      m.team_size desc,
      m.business_name;
end;
$$;

revoke all on function public.match_booking_workers(uuid) from public, anon;
grant execute on function public.match_booking_workers(uuid) to authenticated;

create or replace function public.auto_assign_new_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_provider uuid;
begin
  if new.provider_id is not null or new.booking_status not in ('PENDING','CONFIRMED') then
    return new;
  end if;

  select m.user_id into selected_provider
  from public._matching_booking_workers(new.id) m
  order by
    m.preferred_match desc,
    m.district_match desc,
    m.block_match desc,
    m.panchayat_match desc,
    m.village_match desc,
    m.distance_km nulls last,
    m.team_size desc,
    m.business_name
  limit 1;

  if selected_provider is not null then
    insert into public.booking_assignment_attempts (
      booking_id, provider_id, assignment_source, status
    ) values (new.id, selected_provider, 'AUTO', 'ASSIGNED');

    update public.bookings
      set provider_id = selected_provider,
          booking_status = 'ASSIGNED',
          updated_at = now()
      where id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function public.auto_assign_new_booking() from public, anon, authenticated;

drop trigger if exists bookings_auto_assign_new on public.bookings;
create trigger bookings_auto_assign_new
after insert on public.bookings
for each row execute function public.auto_assign_new_booking();

create or replace function public.assign_booking(p_booking_id uuid, p_provider_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  old_attempt_id uuid;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found';
  end if;
  if b.booking_status not in ('PENDING','CONFIRMED','ASSIGNED','ACCEPTED') then
    raise exception 'This booking cannot be assigned or reassigned in its current state';
  end if;
  if b.booking_status in ('ASSIGNED','ACCEPTED') and b.provider_id = p_provider_id then
    raise exception 'Choose a different provider to reassign this booking';
  end if;
  if not exists (
    select 1
    from public.vendor_profiles v
    join public.profiles p on p.id = v.user_id
    where v.user_id = p_provider_id
      and v.verification_status = 'APPROVED'
      and v.is_available
      and p.role in ('VENDOR','PANDIT')
  ) then
    raise exception 'Provider must be approved and currently available';
  end if;

  if b.provider_id is not null then
    select a.id into old_attempt_id
    from public.booking_assignment_attempts a
    where a.booking_id = b.id
      and a.provider_id = b.provider_id
      and a.status in ('ASSIGNED','ACCEPTED')
    order by a.assigned_at desc
    limit 1;

    if old_attempt_id is null then
      insert into public.booking_assignment_attempts (
        booking_id, provider_id, assignment_source, status, assigned_at
      ) values (b.id, b.provider_id, 'LEGACY', 'REASSIGNED', coalesce(b.updated_at, now()));
    else
      update public.booking_assignment_attempts
        set status = 'REASSIGNED', responded_at = now()
        where id = old_attempt_id;
    end if;
  end if;

  insert into public.booking_assignment_attempts (
    booking_id, provider_id, assigned_by, assignment_source, status
  ) values (b.id, p_provider_id, (select auth.uid()), 'ADMIN', 'ASSIGNED');

  update public.bookings
    set provider_id = p_provider_id,
        booking_status = 'ASSIGNED',
        updated_at = now()
    where id = b.id
    returning * into b;
  return b;
end;
$$;

revoke all on function public.assign_booking(uuid, uuid) from public, anon;
grant execute on function public.assign_booking(uuid, uuid) to authenticated;

create or replace function public.transition_booking(
  p_booking_id uuid,
  p_next public.booking_state,
  p_reason text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  next_provider_id uuid;
  attempt_id uuid;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found';
  end if;
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  if public.is_admin() then
    null;
  elsif p_next = 'CANCELLED' and b.customer_id = (select auth.uid()) and b.booking_status in ('PENDING','CONFIRMED','ASSIGNED') then
    null;
  elsif b.provider_id = (select auth.uid()) and p_next in ('ACCEPTED','REJECTED','ON_THE_WAY','ARRIVED','IN_PROGRESS','COMPLETED')
    and ((b.booking_status = 'ASSIGNED' and p_next in ('ACCEPTED','REJECTED')) or
         (b.booking_status = 'ACCEPTED' and p_next = 'ON_THE_WAY') or
         (b.booking_status = 'ON_THE_WAY' and p_next = 'ARRIVED') or
         (b.booking_status = 'ARRIVED' and p_next = 'IN_PROGRESS') or
         (b.booking_status = 'IN_PROGRESS' and p_next = 'COMPLETED')) then
    null;
  else
    raise exception 'Transition not permitted';
  end if;

  if p_next = 'REJECTED'
     and b.booking_status = 'ASSIGNED'
     and b.provider_id = (select auth.uid())
     and not public.is_admin() then
    select a.id into attempt_id
    from public.booking_assignment_attempts a
    where a.booking_id = b.id
      and a.provider_id = b.provider_id
      and a.status in ('ASSIGNED','ACCEPTED')
    order by a.assigned_at desc
    limit 1;

    if attempt_id is null then
      insert into public.booking_assignment_attempts (
        booking_id, provider_id, assignment_source, status, assigned_at, responded_at
      ) values (b.id, b.provider_id, 'LEGACY', 'REJECTED', coalesce(b.updated_at, now()), now());
    else
      update public.booking_assignment_attempts
        set status = 'REJECTED', responded_at = now()
        where id = attempt_id;
    end if;

    select m.user_id into next_provider_id
    from public._matching_booking_workers(b.id) m
    where not exists (
      select 1
      from public.booking_assignment_attempts a
      where a.booking_id = b.id
        and a.provider_id = m.user_id
    )
    order by
      m.preferred_match desc,
      m.district_match desc,
      m.block_match desc,
      m.panchayat_match desc,
      m.village_match desc,
      m.distance_km nulls last,
      m.team_size desc,
      m.business_name
    limit 1;

    if next_provider_id is not null then
      insert into public.booking_assignment_attempts (
        booking_id, provider_id, assignment_source, status
      ) values (b.id, next_provider_id, 'AUTO', 'ASSIGNED');
    end if;

    update public.bookings
      set provider_id = next_provider_id,
          booking_status = case when next_provider_id is null then 'PENDING'::public.booking_state else 'ASSIGNED'::public.booking_state end,
          updated_at = now()
      where id = b.id
      returning * into b;
    return b;
  end if;

  select a.id into attempt_id
  from public.booking_assignment_attempts a
  where a.booking_id = b.id
    and a.provider_id = b.provider_id
    and a.status = 'ASSIGNED'
  order by a.assigned_at desc
  limit 1;

  if p_next = 'ACCEPTED' then
    if attempt_id is null and b.provider_id is not null then
      insert into public.booking_assignment_attempts (
        booking_id, provider_id, assignment_source, status, assigned_at, responded_at
      ) values (b.id, b.provider_id, 'LEGACY', 'ACCEPTED', coalesce(b.updated_at, now()), now());
    else
      update public.booking_assignment_attempts
        set status = 'ACCEPTED', responded_at = now()
        where id = attempt_id;
    end if;
  elsif p_next in ('COMPLETED','CANCELLED') then
    update public.booking_assignment_attempts
      set status = case when p_next = 'COMPLETED' then 'COMPLETED' else 'CANCELLED' end,
          responded_at = now()
      where id = attempt_id;
  elsif p_next = 'REJECTED' then
    update public.booking_assignment_attempts
      set status = 'REJECTED', responded_at = now()
      where id = attempt_id;
  end if;

  update public.bookings
    set booking_status = p_next,
        cancellation_reason = case when p_next = 'CANCELLED' then p_reason else cancellation_reason end,
        updated_at = now()
    where id = p_booking_id
    returning * into b;

  if p_next in ('COMPLETED','CANCELLED','REJECTED') then
    update public.live_locations
      set is_sharing = false, updated_at = now()
      where booking_id = p_booking_id;
  end if;
  return b;
end;
$$;

revoke all on function public.transition_booking(uuid, public.booking_state, text) from public;
grant execute on function public.transition_booking(uuid, public.booking_state, text) to authenticated;

create or replace function public.create_booking_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications(recipient_id, type, title, message, data)
    values (new.customer_id, 'BOOKING_CREATED', 'Booking request received',
      'Your booking request has been received.', jsonb_build_object('booking_id', new.id));

    insert into public.notifications(recipient_id, type, title, message, data)
    select p.id, 'NEW_BOOKING_REQUEST', 'New booking request',
      'A new service booking is waiting in the assignment queue.',
      jsonb_build_object('booking_id', new.id)
    from public.profiles p
    where p.role in ('ADMIN','SUPER_ADMIN');
  elsif new.booking_status is distinct from old.booking_status then
    insert into public.notifications(recipient_id, type, title, message, data)
    values (
      new.customer_id,
      case new.booking_status
        when 'COMPLETED' then 'BOOKING_COMPLETED'
        when 'CONFIRMED' then 'BOOKING_CONFIRMED'
        when 'ASSIGNED' then 'VENDOR_ASSIGNED'
        when 'ACCEPTED' then 'VENDOR_ACCEPTED'
        when 'ON_THE_WAY' then 'VENDOR_ON_THE_WAY'
        when 'ARRIVED' then 'VENDOR_ARRIVED'
        else 'BOOKING_UPDATED'
      end,
      'Booking update',
      format('Your booking status is now %s.', replace(new.booking_status::text, '_', ' ')),
      jsonb_build_object('booking_id', new.id, 'status', new.booking_status)
    );
  end if;

  if new.provider_id is not null and (tg_op = 'INSERT' or new.provider_id is distinct from old.provider_id) then
    insert into public.notifications(recipient_id, type, title, message, data)
    values (new.provider_id, 'VENDOR_ASSIGNED', 'New booking assigned',
      'A booking has been assigned to you.', jsonb_build_object('booking_id', new.id));

    if tg_op = 'UPDATE' and old.provider_id is not null then
      insert into public.notifications(recipient_id, type, title, message, data)
      values (new.customer_id, 'VENDOR_REASSIGNED', 'Provider updated',
        'Your booking has been assigned to another available provider.',
        jsonb_build_object('booking_id', new.id, 'provider_id', new.provider_id));
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists bookings_create_notification on public.bookings;
create trigger bookings_create_notification
after insert or update of booking_status, provider_id on public.bookings
for each row execute procedure public.create_booking_notification();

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
      service_radius, location_id, verification_status, account_type, team_size,
      team_members, service_area, is_available, district, block, panchayat, village, ward, full_address
    )
    values (
      a.user_id, a.vendor_type, a.business_name, a.experience, a.phone, a.email, a.address, a.city, a.state, a.pincode,
      a.service_radius, a.location_id, 'APPROVED', coalesce(a.account_type, 'INDIVIDUAL'),
      coalesce(a.team_size, 1), coalesce(a.team_members, '{}'::text[]), a.service_area, coalesce(a.is_available, true),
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
      service_radius = excluded.service_radius,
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

    if a.latitude is not null and a.longitude is not null then
      insert into public.provider_service_locations (provider_id, latitude, longitude, updated_at)
      values (a.user_id, a.latitude, a.longitude, now())
      on conflict (provider_id) do update
        set latitude = excluded.latitude, longitude = excluded.longitude, updated_at = now();
    else
      delete from public.provider_service_locations where provider_id = a.user_id;
    end if;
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

create or replace function public.update_provider_availability(p_is_available boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
begin
  if actor is null or p_is_available is null then
    raise exception 'Authentication and an availability value are required';
  end if;

  update public.vendor_profiles
    set is_available = p_is_available, updated_at = now()
    where user_id = actor
      and verification_status = 'APPROVED'
      and exists (
        select 1 from public.profiles p
        where p.id = actor and p.role in ('VENDOR','PANDIT')
      );
  if not found then
    raise exception 'An approved provider profile is required';
  end if;
  return p_is_available;
end;
$$;

revoke all on function public.update_provider_availability(boolean) from public, anon;
grant execute on function public.update_provider_availability(boolean) to authenticated;

create or replace function public.update_provider_service_coverage(
  p_service_radius_km numeric,
  p_latitude double precision,
  p_longitude double precision
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
begin
  if actor is null then
    raise exception 'Authentication required';
  end if;
  if p_service_radius_km is null or p_service_radius_km not between 1 and 500 then
    raise exception 'Service radius must be between 1 and 500 km';
  end if;
  if (p_latitude is null) <> (p_longitude is null) then
    raise exception 'Both service coordinates are required';
  end if;
  if p_latitude is not null and (p_latitude not between -90 and 90 or p_longitude not between -180 and 180) then
    raise exception 'Invalid service coordinates';
  end if;

  update public.vendor_profiles
    set service_radius = p_service_radius_km,
        updated_at = now()
    where user_id = actor
      and verification_status = 'APPROVED'
      and exists (
        select 1 from public.profiles p
        where p.id = actor and p.role in ('VENDOR','PANDIT')
      );
  if not found then
    raise exception 'An approved provider profile is required';
  end if;

  if p_latitude is null then
    delete from public.provider_service_locations where provider_id = actor;
  else
    insert into public.provider_service_locations (provider_id, latitude, longitude, updated_at)
    values (actor, p_latitude, p_longitude, now())
    on conflict (provider_id) do update
      set latitude = excluded.latitude, longitude = excluded.longitude, updated_at = now();
  end if;
end;
$$;

revoke all on function public.update_provider_service_coverage(numeric, double precision, double precision) from public, anon;
grant execute on function public.update_provider_service_coverage(numeric, double precision, double precision) to authenticated;

create or replace function public.get_provider_service_coverage(p_provider_id uuid)
returns table (
  latitude double precision,
  longitude double precision,
  service_radius_km numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
     or ((select auth.uid()) <> p_provider_id and not public.is_staff_or_admin()) then
    raise exception 'Provider coverage access denied';
  end if;

  return query
    select loc.latitude, loc.longitude, v.service_radius
    from public.vendor_profiles v
    left join public.provider_service_locations loc on loc.provider_id = v.user_id
    where v.user_id = p_provider_id
      and v.verification_status = 'APPROVED';
end;
$$;

revoke all on function public.get_provider_service_coverage(uuid) from public, anon;
grant execute on function public.get_provider_service_coverage(uuid) to authenticated;
