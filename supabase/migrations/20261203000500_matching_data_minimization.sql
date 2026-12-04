drop function if exists public.match_booking_workers(uuid);

create function public.match_booking_workers(p_booking_id uuid)
returns table (
  user_id uuid,
  business_name text,
  vendor_type text,
  team_size integer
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
  if (select auth.uid()) is null or not public.is_staff_or_admin() then
    raise exception 'Operations access required';
  end if;

  select * into b
    from public.bookings
    where id = p_booking_id;
  if not found then
    raise exception 'Booking not found';
  end if;

  service_key := lower(regexp_replace(b.booking_type, '[^a-zA-Z0-9]+', '_', 'g'));
  if service_key in ('pandit_ji','priest','astrologer') then
    service_key := 'pandit';
  end if;

  return query
    select v.user_id, v.business_name, v.vendor_type, v.team_size
    from public.vendor_profiles v
    join public.profiles p on p.id = v.user_id
    where v.verification_status = 'APPROVED'
      and v.is_available
      and p.role in ('VENDOR','PANDIT')
      and (
        b.preferred_worker_id is null
        or v.user_id = b.preferred_worker_id
        or lower(v.vendor_type) = service_key
      )
      and (
        b.location_id is null
        or v.location_id is null
        or v.location_id = b.location_id
      )
      and (coalesce(b.village, '') = '' or v.village is null or lower(v.village) = lower(b.village))
      and (coalesce(b.panchayat, '') = '' or v.panchayat is null or lower(v.panchayat) = lower(b.panchayat))
      and (coalesce(b.block, '') = '' or v.block is null or lower(v.block) = lower(b.block))
      and (coalesce(b.district, '') = '' or v.district is null or lower(v.district) = lower(b.district))
    order by
      case when b.preferred_worker_id = v.user_id then 0 else 1 end,
      case when b.location_id is not null and v.location_id = b.location_id then 0 else 1 end,
      v.team_size desc,
      v.business_name;
end;
$$;

revoke all on function public.match_booking_workers(uuid) from public, anon;
grant execute on function public.match_booking_workers(uuid) to authenticated;
