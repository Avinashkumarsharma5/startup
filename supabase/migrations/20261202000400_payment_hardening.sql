create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  provider text not null default 'RAZORPAY',
  event_type text not null,
  gateway_order_id text,
  gateway_payment_id text,
  amount numeric(12,2),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists payment_events_booking_idx
  on public.payment_events(booking_id,created_at desc);
create unique index if not exists payments_gateway_payment_unique
  on public.payments(gateway_payment_id)
  where gateway_payment_id is not null;

alter table public.payment_events enable row level security;
create policy "payment events parties or operations read" on public.payment_events
for select to authenticated using (
  exists (
    select 1 from public.bookings b
    where b.id=booking_id
      and (b.customer_id=(select auth.uid()) or b.provider_id=(select auth.uid()) or public.is_staff_or_admin())
  )
);

create or replace function public.log_payment_event(
  p_booking_id uuid,
  p_event_type text,
  p_gateway_order_id text default null,
  p_gateway_payment_id text default null,
  p_amount numeric default null,
  p_payload jsonb default '{}'::jsonb
) returns public.payment_events language plpgsql security definer set search_path='' as $$
declare event public.payment_events;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;
  insert into public.payment_events(
    booking_id,provider,event_type,gateway_order_id,gateway_payment_id,amount,payload
  ) values (
    p_booking_id,'RAZORPAY',p_event_type,p_gateway_order_id,p_gateway_payment_id,p_amount,p_payload
  ) returning * into event;
  return event;
end;
$$;
revoke all on function public.log_payment_event(uuid,text,text,text,numeric,jsonb) from public,anon;
grant execute on function public.log_payment_event(uuid,text,text,text,numeric,jsonb) to authenticated;

create or replace function public.update_payout_status(
  p_booking_id uuid,
  p_status text
) returns public.payout_ledger language plpgsql security definer set search_path='' as $$
declare payout public.payout_ledger;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;
  if p_status not in ('PENDING','PROCESSING','PAID','FAILED','ON_HOLD') then
    raise exception 'Invalid payout status';
  end if;
  update public.payout_ledger
    set status=p_status,
      paid_at=case when p_status='PAID' then now() else paid_at end,
      updated_at=now()
    where booking_id=p_booking_id
    returning * into payout;
  if not found then raise exception 'Payout ledger entry not found'; end if;
  return payout;
end;
$$;
revoke all on function public.update_payout_status(uuid,text) from public,anon;
grant execute on function public.update_payout_status(uuid,text) to authenticated;

create or replace function public.create_notification(
  p_recipient_id uuid,
  p_type text,
  p_title text,
  p_message text,
  p_data jsonb default '{}'::jsonb
) returns public.notifications language plpgsql security definer set search_path='' as $$
declare n public.notifications;
begin
  if (select auth.uid()) is null or not public.is_staff_or_admin() then
    raise exception 'Operations access required';
  end if;
  insert into public.notifications(recipient_id,type,title,message,data)
  values(p_recipient_id,p_type,p_title,p_message,coalesce(p_data,'{}'::jsonb))
  returning * into n;
  return n;
end;
$$;
revoke all on function public.create_notification(uuid,text,text,text,jsonb) from public,anon;
grant execute on function public.create_notification(uuid,text,text,text,jsonb) to authenticated;

create or replace function public.review_vendor_application(p_application_id uuid, p_status public.vendor_status, p_rejection_reason text default null)
returns public.vendor_applications language plpgsql security definer set search_path='' as $$
declare a public.vendor_applications; reviewer uuid := (select auth.uid());
begin
  if reviewer is null or not public.is_admin() then raise exception 'Administrator privileges required'; end if;
  if p_status not in ('APPROVED','REJECTED','SUSPENDED') then raise exception 'Invalid review status'; end if;
  update public.vendor_applications set
    status=p_status,
    rejection_reason=case when p_status='REJECTED' then p_rejection_reason else null end,
    reviewed_at=now(), reviewed_by=reviewer, updated_at=now()
    where id=p_application_id returning * into a;
  if not found then raise exception 'Application not found'; end if;
  update public.profiles set
    role=case
      when p_status='APPROVED' and lower(a.vendor_type)='pandit' then 'PANDIT'::public.app_role
      when p_status='APPROVED' then 'VENDOR'::public.app_role
      when p_status='SUSPENDED' then role
      else 'CUSTOMER'::public.app_role
    end,
    updated_at=now()
    where id=a.user_id;
  if p_status='APPROVED' then
    insert into public.vendor_profiles(
      user_id,vendor_type,business_name,description,phone,email,address,city,state,pincode,
      verification_status,account_type,team_size,team_members,service_area,is_available,
      district,block,panchayat,village,ward,full_address
    ) values (
      a.user_id,a.vendor_type,a.business_name,a.experience,a.phone,a.email,a.address,a.city,a.state,a.pincode,
      'APPROVED',coalesce(a.account_type,'INDIVIDUAL'),coalesce(a.team_size,1),
      coalesce(a.team_members,'{}'::text[]),a.service_area,coalesce(a.is_available,true),
      a.district,a.block,a.panchayat,a.village,a.ward,a.full_address
    )
    on conflict(user_id) do update set
      vendor_type=excluded.vendor_type,business_name=excluded.business_name,description=excluded.description,
      phone=excluded.phone,email=excluded.email,address=excluded.address,city=excluded.city,state=excluded.state,
      pincode=excluded.pincode,verification_status='APPROVED',account_type=excluded.account_type,
      team_size=excluded.team_size,team_members=excluded.team_members,service_area=excluded.service_area,
      is_available=excluded.is_available,district=excluded.district,block=excluded.block,
      panchayat=excluded.panchayat,village=excluded.village,ward=excluded.ward,
      full_address=excluded.full_address,updated_at=now();
  else
    update public.vendor_profiles set verification_status=p_status, updated_at=now() where user_id=a.user_id;
  end if;
  return a;
end;
$$;
revoke all on function public.review_vendor_application(uuid, public.vendor_status, text) from public;
grant execute on function public.review_vendor_application(uuid, public.vendor_status, text) to authenticated;
