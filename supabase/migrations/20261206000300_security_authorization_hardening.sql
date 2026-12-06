create or replace function public.is_active_provider(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.vendor_profiles v on v.user_id = p.id
    where p.id = p_user_id
      and p.status = 'ACTIVE'
      and p.role in ('VENDOR','PANDIT')
      and v.verification_status = 'APPROVED'
  );
$$;
revoke all on function public.is_active_provider(uuid) from public, anon;
grant execute on function public.is_active_provider(uuid) to authenticated;

create or replace function public.submit_booking_quotation(
  p_booking_id uuid,
  p_amount numeric,
  p_items jsonb default '[]'::jsonb,
  p_notes text default null
)
returns public.booking_quotations
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  q public.booking_quotations;
  b public.bookings;
  items_value jsonb := coalesce(p_items, '[]'::jsonb);
begin
  if actor is null then
    raise exception 'Authentication required';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 then
    raise exception 'Invalid quotation amount';
  end if;
  if jsonb_typeof(items_value) <> 'array' then
    raise exception 'Quotation items must be an array';
  end if;
  if jsonb_array_length(items_value) > 100 then
    raise exception 'Quotation items must contain at most 100 entries';
  end if;
  if p_notes is not null and length(p_notes) > 2000 then
    raise exception 'Quotation notes must be 2,000 characters or fewer';
  end if;

  select * into b
  from public.bookings
  where id = p_booking_id
  for update;
  if not found then
    raise exception 'Booking not found';
  end if;
  if not public.is_admin() then
    if b.provider_id is distinct from actor then
      raise exception 'Only the assigned provider or administrator can submit a quotation';
    end if;
    if not public.is_active_provider(actor) then
      raise exception 'An approved active provider is required to submit a quotation';
    end if;
  end if;
  if b.provider_id is null then
    raise exception 'Assign a provider before submitting a quotation';
  end if;
  if b.pricing_type <> 'INSPECTION' then
    raise exception 'This booking does not accept a quotation';
  end if;
  if b.booking_status in ('COMPLETED','CANCELLED','REJECTED') then
    raise exception 'Booking is closed';
  end if;

  update public.booking_quotations
  set status = 'EXPIRED', updated_at = now()
  where booking_id = p_booking_id and status = 'PENDING';

  insert into public.booking_quotations(
    booking_id, provider_id, amount, items, notes, status, expires_at
  ) values (
    p_booking_id, b.provider_id, p_amount, items_value, coalesce(p_notes, ''), 'PENDING', now() + interval '7 days'
  )
  returning * into q;

  return q;
end;
$$;
revoke all on function public.submit_booking_quotation(uuid, numeric, jsonb, text) from public, anon;
grant execute on function public.submit_booking_quotation(uuid, numeric, jsonb, text) to authenticated;

create or replace function public.guard_active_provider_booking_transition()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) = old.provider_id
    and new.booking_status is distinct from old.booking_status
    and new.booking_status in ('ACCEPTED','REJECTED','ON_THE_WAY','ARRIVED','IN_PROGRESS','COMPLETED')
    and not public.is_active_provider(old.provider_id) then
    raise exception 'An approved active provider is required to update this booking';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_active_provider_booking_transition() from public, anon, authenticated;
drop trigger if exists bookings_require_active_provider on public.bookings;
create trigger bookings_require_active_provider
before update of booking_status on public.bookings
for each row execute procedure public.guard_active_provider_booking_transition();

drop policy if exists "live location booking parties read" on public.live_locations;
create policy "live location booking parties read"
  on public.live_locations for select to authenticated
  using (
    exists (
      select 1
      from public.bookings b
      where b.id = booking_id
        and b.booking_status in ('ASSIGNED','ACCEPTED','ON_THE_WAY','ARRIVED','IN_PROGRESS')
        and (
          b.customer_id = (select auth.uid())
          or (b.provider_id = (select auth.uid()) and public.is_active_provider((select auth.uid())))
          or public.is_staff_or_admin()
        )
    )
  );

drop policy if exists "assigned provider publishes location" on public.live_locations;
create policy "assigned active provider publishes location"
  on public.live_locations for all to authenticated
  using (
    provider_id = (select auth.uid())
    and public.is_active_provider((select auth.uid()))
    and exists (
      select 1 from public.bookings b
      where b.id = booking_id
        and b.provider_id = (select auth.uid())
        and b.booking_status in ('ASSIGNED','ACCEPTED','ON_THE_WAY','ARRIVED','IN_PROGRESS')
    )
  )
  with check (
    provider_id = (select auth.uid())
    and public.is_active_provider((select auth.uid()))
    and exists (
      select 1 from public.bookings b
      where b.id = booking_id
        and b.provider_id = (select auth.uid())
        and b.booking_status in ('ASSIGNED','ACCEPTED','ON_THE_WAY','ARRIVED','IN_PROGRESS')
    )
  );

create or replace function public.prevent_duplicate_vendor_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('PENDING','APPROVED') then
    perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
    if exists (
      select 1
      from public.vendor_applications a
      where a.user_id = new.user_id
        and a.id is distinct from new.id
        and a.status in ('PENDING','APPROVED')
    ) then
      raise exception 'A pending or approved vendor application already exists for this account';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.prevent_duplicate_vendor_application() from public, anon, authenticated;
drop trigger if exists vendor_applications_prevent_duplicate on public.vendor_applications;
create trigger vendor_applications_prevent_duplicate
before insert or update of status, user_id on public.vendor_applications
for each row execute procedure public.prevent_duplicate_vendor_application();

drop policy if exists "vendor private documents own path" on storage.objects;
drop policy if exists "vendor documents owner read" on storage.objects;
drop policy if exists "vendor documents owner insert" on storage.objects;
drop policy if exists "vendor documents owner update" on storage.objects;
drop policy if exists "vendor documents owner delete" on storage.objects;

create policy "vendor documents owner read"
  on storage.objects for select to authenticated
  using (
    bucket_id in ('vendor-documents','vendor-portfolio')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "vendor documents owner insert"
  on storage.objects for insert to authenticated
  with check (
    (storage.foldername(name))[1] = (select auth.uid())::text
    and (
      (bucket_id = 'vendor-documents' and lower(storage.extension(name)) in ('pdf','jpg','jpeg','png'))
      or (bucket_id = 'vendor-portfolio' and lower(storage.extension(name)) in ('pdf','jpg','jpeg','png','webp'))
    )
  );
create policy "vendor documents owner update"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('vendor-documents','vendor-portfolio')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    (storage.foldername(name))[1] = (select auth.uid())::text
    and (
      (bucket_id = 'vendor-documents' and lower(storage.extension(name)) in ('pdf','jpg','jpeg','png'))
      or (bucket_id = 'vendor-portfolio' and lower(storage.extension(name)) in ('pdf','jpg','jpeg','png','webp'))
    )
  );
create policy "vendor documents owner delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('vendor-documents','vendor-portfolio')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create or replace function public.log_vendor_document_access(
  p_owner_id uuid,
  p_bucket text,
  p_object_path text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare actor uuid := (select auth.uid());
begin
  if actor is null or not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;
  if p_owner_id is null
    or p_bucket is null
    or p_bucket not in ('vendor-documents','vendor-portfolio')
    or p_object_path is null
    or split_part(p_object_path, '/', 1) is distinct from p_owner_id::text then
    raise exception 'Invalid vendor document reference';
  end if;
  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = p_bucket and o.name = p_object_path
  ) then
    raise exception 'Vendor document not found';
  end if;

  insert into public.audit_logs(actor_user_id, target_user_id, action, metadata)
  values (
    actor, p_owner_id, 'VENDOR_DOCUMENT_SIGNED_URL_REQUESTED',
    jsonb_build_object('bucket', p_bucket, 'object_path', p_object_path, 'expires_in_seconds', 60)
  );
end;
$$;
revoke all on function public.log_vendor_document_access(uuid, text, text) from public, anon;
grant execute on function public.log_vendor_document_access(uuid, text, text) to authenticated;

create or replace function public.purge_ended_booking_locations()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare deleted_rows bigint;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'Scheduled service-role execution required';
  end if;
  delete from public.live_locations l
  using public.bookings b
  where b.id = l.booking_id
    and b.booking_status in ('COMPLETED','CANCELLED','REJECTED')
    and b.updated_at < now() - interval '30 days';
  get diagnostics deleted_rows = row_count;
  return deleted_rows;
end;
$$;
revoke all on function public.purge_ended_booking_locations() from public, anon, authenticated;
grant execute on function public.purge_ended_booking_locations() to service_role;
