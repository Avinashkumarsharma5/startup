alter table public.bookings
  add column if not exists booking_number text,
  add column if not exists address_id uuid,
  add column if not exists contractor_id uuid references public.profiles(id) on delete restrict,
  add column if not exists description text,
  add column if not exists preferred_time_slot text,
  add column if not exists scheduled_at timestamptz,
  add column if not exists assignment_status text not null default 'AWAITING_ADMIN_ASSIGNMENT'
    check (assignment_status in ('AWAITING_ADMIN_ASSIGNMENT','ASSIGNMENT_OFFERED','AWAITING_PROVIDER_ACCEPTANCE','ASSIGNED','REJECTED','EXPIRED','REASSIGNING','CANCELLED')),
  add column if not exists final_amount numeric(12,2) check (final_amount is null or final_amount >= 0),
  add column if not exists completed_at timestamptz;

create unique index if not exists bookings_booking_number_uidx
  on public.bookings(booking_number) where booking_number is not null;

create or replace function public.assign_booking_number()
returns trigger
language plpgsql
set search_path=''
as $$
begin
  if new.booking_number is null then
    new.booking_number := 'SK-'||to_char(now(), 'YYYYMMDD')||'-'||upper(substr(replace(new.id::text,'-',''),1,8));
  end if;
  return new;
end;
$$;
revoke all on function public.assign_booking_number() from public,anon,authenticated;
drop trigger if exists bookings_assign_number on public.bookings;
create trigger bookings_assign_number
before insert on public.bookings
for each row execute procedure public.assign_booking_number();

update public.bookings
set booking_number='SK-'||to_char(created_at,'YYYYMMDD')||'-'||upper(substr(replace(id::text,'-',''),1,8))
where booking_number is null;

alter table public.booking_assignment_attempts
  add column if not exists expires_at timestamptz,
  add column if not exists rejected_at timestamptz,
  add column if not exists accepted_at timestamptz,
  add column if not exists idempotency_key text,
  add column if not exists rejection_reason text;

create unique index if not exists booking_assignment_attempt_active_uidx
  on public.booking_assignment_attempts(booking_id)
  where status='ASSIGNED';

create unique index if not exists booking_assignment_attempt_idempotency_uidx
  on public.booking_assignment_attempts(idempotency_key)
  where idempotency_key is not null;

create or replace function public.set_assignment_offer_expiry()
returns trigger
language plpgsql
set search_path=''
as $$
begin
  if new.status='ASSIGNED' then
    if new.expires_at is null then
      select now() + make_interval(mins => s.offer_expiry_minutes)
        into new.expires_at
      from public.booking_assignment_settings s
      where s.id='GLOBAL';
      new.expires_at := coalesce(new.expires_at, now()+interval '30 minutes');
    end if;
  end if;
  if new.status='ACCEPTED' and new.accepted_at is null then
    new.accepted_at := coalesce(new.responded_at,now());
  end if;
  if new.status='REJECTED' and new.rejected_at is null then
    new.rejected_at := coalesce(new.responded_at,now());
  end if;
  return new;
end;
$$;
revoke all on function public.set_assignment_offer_expiry() from public,anon,authenticated;
drop trigger if exists booking_assignment_offer_expiry on public.booking_assignment_attempts;
create trigger booking_assignment_offer_expiry
before insert or update of status,expires_at on public.booking_assignment_attempts
for each row execute procedure public.set_assignment_offer_expiry();

create table if not exists public.booking_status_history (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references public.profiles(id),
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists booking_status_history_booking_idx
  on public.booking_status_history(booking_id,created_at desc);
alter table public.booking_status_history enable row level security;
create policy "booking status history parties or operations read"
  on public.booking_status_history for select to authenticated
  using (
    public.is_staff_or_admin()
    or exists (
      select 1 from public.bookings b
      where b.id=booking_id
        and (b.customer_id=(select auth.uid()) or b.provider_id=(select auth.uid()))
    )
  );
grant select on public.booking_status_history to authenticated;

create or replace function public.record_booking_status_history()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
begin
  if tg_op='UPDATE' and new.booking_status is distinct from old.booking_status then
    insert into public.booking_status_history(
      booking_id,old_status,new_status,changed_by,reason,metadata
    ) values (
      new.id,old.booking_status::text,new.booking_status::text,(select auth.uid()),
      new.cancellation_reason,jsonb_build_object(
        'provider_id',new.provider_id,
        'assignment_status',new.assignment_status
      )
    );
  elsif tg_op='INSERT' then
    insert into public.booking_status_history(
      booking_id,old_status,new_status,changed_by,metadata
    ) values (
      new.id,null,new.booking_status::text,(select auth.uid()),
      jsonb_build_object('booking_number',new.booking_number)
    );
  end if;
  return new;
end;
$$;
revoke all on function public.record_booking_status_history() from public,anon,authenticated;
drop trigger if exists bookings_record_status_history on public.bookings;
create trigger bookings_record_status_history
after insert or update of booking_status,cancellation_reason,assignment_status,provider_id
on public.bookings
for each row execute procedure public.record_booking_status_history();

create table if not exists public.booking_assignment_logs (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  event_type text not null,
  candidates jsonb not null default '[]'::jsonb,
  selected_provider_id uuid references public.profiles(id),
  reason text,
  performed_by uuid references public.profiles(id),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists booking_assignment_logs_booking_idx
  on public.booking_assignment_logs(booking_id,created_at desc);
alter table public.booking_assignment_logs enable row level security;
create policy "assignment logs operations read"
  on public.booking_assignment_logs for select to authenticated
  using (public.is_staff_or_admin());
grant select on public.booking_assignment_logs to authenticated;

create table if not exists public.booking_reschedule_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  requested_by uuid not null references public.profiles(id),
  requested_date date not null,
  requested_time time,
  reason text,
  status text not null default 'PENDING'
    check (status in ('PENDING','APPROVED','REJECTED')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.booking_reschedule_requests enable row level security;
create policy "reschedule booking parties read"
  on public.booking_reschedule_requests for select to authenticated
  using (
    public.is_staff_or_admin()
    or requested_by=(select auth.uid())
    or exists (
      select 1 from public.bookings b
      where b.id=booking_id
        and (b.customer_id=(select auth.uid()) or b.provider_id=(select auth.uid()))
    )
  );
grant select,insert,update on public.booking_reschedule_requests to authenticated;

create table if not exists public.booking_cancellation_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  requested_by uuid not null references public.profiles(id),
  reason text not null,
  refund_status text not null default 'PENDING_BUSINESS_APPROVAL'
    check (refund_status in ('PENDING_BUSINESS_APPROVAL','NOT_APPLICABLE','APPROVED','REJECTED','PENDING','PAID')),
  status text not null default 'PENDING'
    check (status in ('PENDING','APPROVED','REJECTED')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.booking_cancellation_requests enable row level security;
create policy "cancellation booking parties read"
  on public.booking_cancellation_requests for select to authenticated
  using (
    public.is_staff_or_admin()
    or requested_by=(select auth.uid())
    or exists (
      select 1 from public.bookings b
      where b.id=booking_id
        and (b.customer_id=(select auth.uid()) or b.provider_id=(select auth.uid()))
    )
  );
grant select,insert,update on public.booking_cancellation_requests to authenticated;

create table if not exists public.booking_assignment_settings (
  id text primary key,
  assignment_mode text not null default 'AUTO_ADMIN'
    check (assignment_mode in ('AUTO','ADMIN_ASSISTED','AUTO_ADMIN')),
  offer_expiry_minutes integer not null default 30 check (offer_expiry_minutes between 5 and 1440),
  auto_reassign_enabled boolean not null default true,
  matching_weights jsonb not null default '{"skill":35,"location":25,"verification":20,"availability":10,"distance":5,"rating":3,"fairness":2}'::jsonb,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
alter table public.booking_assignment_settings enable row level security;
create policy "assignment settings operations read"
  on public.booking_assignment_settings for select to authenticated
  using (public.is_staff_or_admin());
create policy "assignment settings admins manage"
  on public.booking_assignment_settings for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
insert into public.booking_assignment_settings(id) values ('GLOBAL') on conflict(id) do nothing;

alter table public.booking_quotations
  add column if not exists revision_number integer not null default 1 check (revision_number > 0),
  add column if not exists labour_amount numeric(12,2) check (labour_amount is null or labour_amount >= 0),
  add column if not exists material_amount numeric(12,2) check (material_amount is null or material_amount >= 0),
  add column if not exists inspection_amount numeric(12,2) check (inspection_amount is null or inspection_amount >= 0),
  add column if not exists additional_amount numeric(12,2) check (additional_amount is null or additional_amount >= 0),
  add column if not exists tax_amount numeric(12,2) check (tax_amount is null or tax_amount >= 0),
  add column if not exists terms text,
  add column if not exists requested_revision boolean not null default false;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values (
  'booking-work-photos','booking-work-photos',false,10485760,
  array['image/jpeg','image/png','image/webp']
) on conflict(id) do nothing;

drop policy if exists "booking parties read work photos" on storage.objects;
create policy "booking parties read work photos"
on storage.objects for select to authenticated
using (
  bucket_id='booking-work-photos'
  and (
    public.is_staff_or_admin()
    or exists (
      select 1
      from public.bookings b
      where
        b.id::text=(storage.foldername(name))[2]
        and (b.customer_id=(select auth.uid()) or b.provider_id=(select auth.uid()))
    )
  )
);

drop policy if exists "customer booking work photos own path" on storage.objects;
create policy "customer booking work photos own path"
on storage.objects for all to authenticated
using (
  bucket_id='booking-work-photos'
  and (storage.foldername(name))[1]=(select auth.uid())::text
)
with check (
  bucket_id='booking-work-photos'
  and (storage.foldername(name))[1]=(select auth.uid())::text
);

create or replace function public.accept_booking_assignment(
  p_booking_id uuid,
  p_idempotency_key text default null
)
returns public.bookings
language plpgsql
security definer
set search_path=''
as $$
declare
  b public.bookings;
  attempt public.booking_assignment_attempts;
  actor uuid := (select auth.uid());
begin
  if actor is null then raise exception 'Authentication required'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  if not found then raise exception 'Booking not found'; end if;
  if b.provider_id is distinct from actor then raise exception 'This assignment does not belong to you'; end if;
  if b.booking_status is distinct from 'ASSIGNED'::public.booking_state then raise exception 'Assignment is no longer active'; end if;

  select * into attempt
  from public.booking_assignment_attempts
  where booking_id=p_booking_id
    and provider_id=actor
    and status='ASSIGNED'
  order by assigned_at desc
  limit 1
  for update;
  if not found then raise exception 'No active assignment offer found'; end if;
  if attempt.expires_at is not null and attempt.expires_at < now() then
    raise exception 'Assignment offer has expired';
  end if;
  if p_idempotency_key is not null then
    if attempt.idempotency_key is not null and attempt.idempotency_key is distinct from p_idempotency_key then
      raise exception 'Idempotency key conflicts with this assignment';
    end if;
    update public.booking_assignment_attempts
      set idempotency_key=p_idempotency_key
      where id=attempt.id
        and idempotency_key is null;
  end if;

  update public.booking_assignment_attempts
  set status='ACCEPTED',accepted_at=now(),responded_at=now()
  where id=attempt.id;

  update public.bookings
  set booking_status='ACCEPTED',
      assignment_status='ASSIGNED',
      updated_at=now()
  where id=p_booking_id
  returning * into b;
  return b;
end;
$$;
revoke all on function public.accept_booking_assignment(uuid,text) from public,anon;
grant execute on function public.accept_booking_assignment(uuid,text) to authenticated;

create or replace function public.reject_booking_assignment(
  p_booking_id uuid,
  p_reason text default null
)
returns public.bookings
language plpgsql
security definer
set search_path=''
as $$
declare
  b public.bookings;
  actor uuid := (select auth.uid());
  attempt public.booking_assignment_attempts;
  next_provider_id uuid;
  settings public.booking_assignment_settings;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  if p_reason is not null and length(p_reason)>1000 then raise exception 'Rejection reason is too long'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  if not found then raise exception 'Booking not found'; end if;
  if b.provider_id is distinct from actor then raise exception 'This assignment does not belong to you'; end if;

  select * into attempt
  from public.booking_assignment_attempts
  where booking_id=p_booking_id and provider_id=actor and status='ASSIGNED'
  order by assigned_at desc limit 1 for update;
  if not found then raise exception 'No active assignment offer found'; end if;

  update public.booking_assignment_attempts
  set status='REJECTED',
      rejection_reason=p_reason,
      rejected_at=now(),
      responded_at=now()
  where id=attempt.id;

  select * into settings from public.booking_assignment_settings where id='GLOBAL';
  if coalesce(settings.auto_reassign_enabled,true) then
    select m.user_id into next_provider_id
    from public._matching_booking_workers(p_booking_id) m
    where not exists (
      select 1 from public.booking_assignment_attempts a
      where a.booking_id=p_booking_id
        and a.provider_id=m.user_id
        and a.status in ('ASSIGNED','ACCEPTED','REJECTED','REASSIGNED','EXPIRED','COMPLETED')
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
  end if;

  if next_provider_id is not null then
    insert into public.booking_assignment_attempts(
      booking_id,provider_id,assignment_source,status
    ) values (p_booking_id,next_provider_id,'AUTO','ASSIGNED');
  end if;

  update public.bookings
  set provider_id=next_provider_id,
      booking_status=case when next_provider_id is null then 'PENDING'::public.booking_state else 'ASSIGNED'::public.booking_state end,
      assignment_status=case when next_provider_id is null then 'AWAITING_ADMIN_ASSIGNMENT' else 'AWAITING_PROVIDER_ACCEPTANCE' end,
      updated_at=now()
  where id=p_booking_id
  returning * into b;
  return b;
end;
$$;
revoke all on function public.reject_booking_assignment(uuid,text) from public,anon;
grant execute on function public.reject_booking_assignment(uuid,text) to authenticated;

create or replace function public.expire_booking_assignment_offers()
returns integer
language plpgsql
security definer
set search_path=''
as $$
declare
  expired_count integer := 0;
  r record;
begin
  for r in
    select a.id,a.booking_id,a.provider_id
    from public.booking_assignment_attempts a
    where a.status='ASSIGNED'
      and a.expires_at is not null
      and a.expires_at < now()
    for update
  loop
    update public.booking_assignment_attempts
    set status='EXPIRED',responded_at=now()
    where id=r.id;

    update public.bookings
    set provider_id=null,
        booking_status='PENDING',
        assignment_status='EXPIRED',
        updated_at=now()
    where id=r.booking_id
      and provider_id=r.provider_id
      and booking_status='ASSIGNED';
    expired_count := expired_count+1;
  end loop;
  return expired_count;
end;
$$;
revoke all on function public.expire_booking_assignment_offers() from public,anon;
revoke all on function public.expire_booking_assignment_offers() from authenticated;

create or replace function public.reassign_booking(
  p_booking_id uuid,
  p_provider_id uuid,
  p_reason text,
  p_idempotency_key text default null
)
returns public.bookings
language plpgsql
security definer
set search_path=''
as $$
declare
  b public.bookings;
  old_attempt public.booking_assignment_attempts;
begin
  if (select auth.uid()) is null or not public.is_admin() then raise exception 'Administrator privileges required'; end if;
  if p_reason is null or length(btrim(p_reason))<3 then raise exception 'Reassignment reason is required'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  if not found then raise exception 'Booking not found'; end if;
  if not exists (
    select 1 from public.vendor_profiles v
    join public.profiles p on p.id=v.user_id
    where v.user_id=p_provider_id
      and v.verification_status='APPROVED'
      and v.is_available
      and p.status='ACTIVE'
  ) then raise exception 'Provider must be approved, active and available'; end if;

  if b.provider_id is not null then
    update public.booking_assignment_attempts
    set status='REASSIGNED',responded_at=now(),rejection_reason=p_reason
    where booking_id=p_booking_id
      and provider_id=b.provider_id
      and status in ('ASSIGNED','ACCEPTED')
    returning * into old_attempt;
  end if;

  insert into public.booking_assignment_attempts(
    booking_id,provider_id,assigned_by,assignment_source,status,idempotency_key,rejection_reason
  ) values (
    p_booking_id,p_provider_id,(select auth.uid()),'ADMIN','ASSIGNED',p_idempotency_key,p_reason
  );

  insert into public.booking_assignment_logs(
    booking_id,event_type,selected_provider_id,reason,performed_by,
    metadata
  ) values (
    p_booking_id,'ADMIN_REASSIGNMENT',p_provider_id,p_reason,(select auth.uid()),
    jsonb_build_object('previous_provider_id',b.provider_id)
  );

  update public.bookings
  set provider_id=p_provider_id,
      booking_status='ASSIGNED',
      assignment_status='AWAITING_PROVIDER_ACCEPTANCE',
      updated_at=now()
  where id=p_booking_id
  returning * into b;
  return b;
end;
$$;
revoke all on function public.reassign_booking(uuid,uuid,text,text) from public,anon;
grant execute on function public.reassign_booking(uuid,uuid,text,text) to authenticated;

create or replace function public.request_booking_reschedule(
  p_booking_id uuid,
  p_requested_date date,
  p_requested_time time,
  p_reason text
)
returns public.booking_reschedule_requests
language plpgsql
security definer
set search_path=''
as $$
declare
  r public.booking_reschedule_requests;
  b public.bookings;
  actor uuid := (select auth.uid());
begin
  if actor is null then raise exception 'Authentication required'; end if;
  if p_requested_date is null or p_requested_date < current_date then raise exception 'Requested date is invalid'; end if;
  if p_reason is null or length(btrim(p_reason))<3 then raise exception 'Reschedule reason is required'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  if not found then raise exception 'Booking not found'; end if;
  if b.customer_id<>actor and b.provider_id<>actor then raise exception 'You cannot request rescheduling for this booking'; end if;

  insert into public.booking_reschedule_requests(
    booking_id,requested_by,requested_date,requested_time,reason
  ) values (p_booking_id,actor,p_requested_date,p_requested_time,p_reason)
  returning * into r;
  return r;
end;
$$;
revoke all on function public.request_booking_reschedule(uuid,date,time,text) from public,anon;
grant execute on function public.request_booking_reschedule(uuid,date,time,text) to authenticated;

create or replace function public.request_booking_cancellation(
  p_booking_id uuid,
  p_reason text
)
returns public.booking_cancellation_requests
language plpgsql
security definer
set search_path=''
as $$
declare
  r public.booking_cancellation_requests;
  b public.bookings;
  actor uuid := (select auth.uid());
begin
  if actor is null then raise exception 'Authentication required'; end if;
  if p_reason is null or length(btrim(p_reason))<3 then raise exception 'Cancellation reason is required'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  if not found then raise exception 'Booking not found'; end if;
  if b.customer_id<>actor and b.provider_id<>actor then raise exception 'You cannot request cancellation for this booking'; end if;
  if b.booking_status in ('COMPLETED','CANCELLED','REJECTED') then raise exception 'Booking is already closed'; end if;

  insert into public.booking_cancellation_requests(
    booking_id,requested_by,reason
  ) values (p_booking_id,actor,p_reason)
  returning * into r;
  return r;
end;
$$;
revoke all on function public.request_booking_cancellation(uuid,text) from public,anon;
grant execute on function public.request_booking_cancellation(uuid,text) to authenticated;

create or replace function public.transition_booking(
  p_booking_id uuid,
  p_next public.booking_state,
  p_reason text default null
)
returns public.bookings
language plpgsql
security definer
set search_path=''
as $$
declare
  b public.bookings;
  actor uuid := (select auth.uid());
  allowed boolean := false;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  if not found then raise exception 'Booking not found'; end if;

  if public.is_admin() then
    if p_reason is null or length(btrim(p_reason))<3 then raise exception 'Admin booking overrides require a reason'; end if;
    allowed := true;
  elsif b.customer_id=actor
    and p_next='CANCELLED'
    and b.booking_status in ('PENDING','CONFIRMED','ASSIGNED','ACCEPTED')
  then
    allowed := true;
  elsif b.provider_id=actor
    and (
      (b.booking_status='ASSIGNED' and p_next='ACCEPTED')
      or (b.booking_status='ACCEPTED' and p_next='ON_THE_WAY')
      or (b.booking_status='ON_THE_WAY' and p_next='ARRIVED')
      or (b.booking_status='ARRIVED' and p_next='IN_PROGRESS')
      or (b.booking_status='IN_PROGRESS' and p_next='COMPLETED')
    )
  then
    allowed := true;
  else
    raise exception 'Transition not permitted';
  end if;

  if not allowed then raise exception 'Transition not permitted'; end if;

  update public.bookings
  set booking_status=p_next,
      assignment_status=case
        when p_next='CANCELLED' then 'CANCELLED'
        when p_next='ACCEPTED' then 'ASSIGNED'
        else assignment_status
      end,
      scheduled_at=case when p_next='CONFIRMED' then scheduled_at else scheduled_at end,
      completed_at=case when p_next='COMPLETED' then now() else completed_at end,
      final_amount=case when p_next='COMPLETED' then coalesce(final_amount,total_amount) else final_amount end,
      cancellation_reason=case when p_next='CANCELLED' then p_reason else cancellation_reason end,
      updated_at=now()
  where id=p_booking_id
  returning * into b;

  update public.booking_assignment_attempts
  set status=case
      when p_next='COMPLETED' then 'COMPLETED'
      when p_next='CANCELLED' then 'CANCELLED'
      else status
    end,
    responded_at=case
      when p_next in ('COMPLETED','CANCELLED') then now()
      else responded_at
    end
  where booking_id=p_booking_id
    and provider_id=b.provider_id
    and status in ('ASSIGNED','ACCEPTED');

  if p_next in ('COMPLETED','CANCELLED','REJECTED') then
    update public.live_locations set is_sharing=false,updated_at=now() where booking_id=p_booking_id;
  end if;
  return b;
end;
$$;
revoke all on function public.transition_booking(uuid,public.booking_state,text) from public,anon;
grant execute on function public.transition_booking(uuid,public.booking_state,text) to authenticated;

create or replace function public.revise_booking_quotation(
  p_quote_id uuid,
  p_labour_amount numeric,
  p_material_amount numeric,
  p_inspection_amount numeric,
  p_additional_amount numeric,
  p_tax_amount numeric,
  p_terms text default null,
  p_notes text default null
)
returns public.booking_quotations
language plpgsql
security definer
set search_path=''
as $$
declare
  old_quote public.booking_quotations;
  new_quote public.booking_quotations;
  b public.bookings;
  actor uuid := (select auth.uid());
  total numeric;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  select q.* into old_quote
  from public.booking_quotations q
  where q.id=p_quote_id
  for update;
  if not found then raise exception 'Quotation not found'; end if;
  select b0.* into b from public.bookings b0 where b0.id=old_quote.booking_id for update;
  if not found then raise exception 'Booking not found'; end if;
  if b.provider_id is distinct from actor then raise exception 'This quotation does not belong to you'; end if;
  if old_quote.status<> 'PENDING' then raise exception 'Only a pending quotation can be revised'; end if;
  total := coalesce(p_labour_amount,0)+coalesce(p_material_amount,0)+coalesce(p_inspection_amount,0)+coalesce(p_additional_amount,0)+coalesce(p_tax_amount,0);
  if total<=0 or total>10000000 then raise exception 'Invalid quotation total'; end if;

  update public.booking_quotations
  set status='EXPIRED',updated_at=now(),requested_revision=true
  where id=p_quote_id;

  insert into public.booking_quotations(
    booking_id,provider_id,amount,items,notes,status,expires_at,
    revision_number,labour_amount,material_amount,inspection_amount,
    additional_amount,tax_amount,terms,requested_revision
  ) values (
    old_quote.booking_id,old_quote.provider_id,total,coalesce(old_quote.items,'[]'::jsonb),
    coalesce(p_notes,old_quote.notes),'PENDING',now()+interval '7 days',
    old_quote.revision_number+1,p_labour_amount,p_material_amount,p_inspection_amount,
    p_additional_amount,p_tax_amount,p_terms,false
  ) returning * into new_quote;
  return new_quote;
end;
$$;
revoke all on function public.revise_booking_quotation(uuid,numeric,numeric,numeric,numeric,numeric,text,text) from public,anon;
grant execute on function public.revise_booking_quotation(uuid,numeric,numeric,numeric,numeric,numeric,text,text) to authenticated;

create or replace function public.run_booking_matching(p_booking_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  candidates jsonb;
begin
  if (select auth.uid()) is null or not public.is_admin() then raise exception 'Administrator privileges required'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'provider_id',m.user_id,
    'provider_type',m.vendor_type,
    'match_score',
      (case when m.preferred_match then 25 else 0 end)
      +(case when m.district_match then 20 else 0 end)
      +(case when m.block_match then 15 else 0 end)
      +(case when m.panchayat_match then 10 else 0 end)
      +(case when m.village_match then 10 else 0 end)
      +(case when m.distance_km is null then 0 else greatest(0,10-m.distance_km/5) end),
    'district_match',m.district_match,
    'block_match',m.block_match,
    'panchayat_match',m.panchayat_match,
    'village_match',m.village_match,
    'distance_km',m.distance_km
  ) order by m.team_size desc,m.business_name),'[]'::jsonb) into candidates
  from public._matching_booking_workers(p_booking_id) m;

  insert into public.booking_assignment_logs(
    booking_id,event_type,candidates,performed_by,
    metadata
  ) values (
    p_booking_id,'MATCH_RUN',candidates,(select auth.uid()),
    jsonb_build_object('candidate_count',jsonb_array_length(candidates))
  );
  return candidates;
end;
$$;
revoke all on function public.run_booking_matching(uuid) from public,anon;
grant execute on function public.run_booking_matching(uuid) to authenticated;
