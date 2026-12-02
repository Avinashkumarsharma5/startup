alter table public.vendor_applications
  add column if not exists district text,
  add column if not exists block text,
  add column if not exists panchayat text,
  add column if not exists village text,
  add column if not exists ward text,
  add column if not exists full_address text,
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

alter table public.vendor_profiles
  add column if not exists district text,
  add column if not exists block text,
  add column if not exists panchayat text,
  add column if not exists village text,
  add column if not exists ward text,
  add column if not exists full_address text;

alter table public.bookings
  add column if not exists district text,
  add column if not exists block text,
  add column if not exists panchayat text,
  add column if not exists village text,
  add column if not exists ward text,
  add column if not exists preferred_worker_id uuid references public.profiles(id),
  add column if not exists pricing_type text not null default 'FIXED'
    check (pricing_type in ('FIXED','INSPECTION'));

create table if not exists public.payout_ledger (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  provider_id uuid not null references public.profiles(id),
  gross_amount numeric(12,2) not null check (gross_amount >= 0),
  platform_commission numeric(12,2) not null check (platform_commission >= 0),
  provider_payout numeric(12,2) not null check (provider_payout >= 0),
  currency char(3) not null default 'INR',
  status text not null default 'PENDING'
    check (status in ('PENDING','PROCESSING','PAID','FAILED','ON_HOLD')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payout_ledger_provider_idx
  on public.payout_ledger(provider_id,created_at desc);
alter table public.payout_ledger enable row level security;
create policy "payout provider or operations read" on public.payout_ledger
for select to authenticated using (
  provider_id=(select auth.uid()) or public.is_staff_or_admin()
);

create or replace function public.match_booking_workers(p_booking_id uuid)
returns setof public.vendor_profiles language plpgsql stable security definer set search_path='' as $$
declare b public.bookings;
begin
  if (select auth.uid()) is null or not public.is_staff_or_admin() then
    raise exception 'Operations access required';
  end if;
  select * into b from public.bookings where id=p_booking_id;
  if not found then raise exception 'Booking not found'; end if;
  return query
    select v.* from public.vendor_profiles v
    join public.profiles p on p.id=v.user_id
    where v.verification_status='APPROVED'
      and v.is_available
      and p.role in ('VENDOR','PANDIT')
      and (
        b.preferred_worker_id is null
        or v.user_id=b.preferred_worker_id
        or v.vendor_type=lower(regexp_replace(b.booking_type,'[^a-zA-Z0-9]+','_','g'))
      )
      and (
        coalesce(b.village,'')=''
        or v.village is null
        or lower(v.village)=lower(b.village)
      )
      and (
        coalesce(b.panchayat,'')=''
        or v.panchayat is null
        or lower(v.panchayat)=lower(b.panchayat)
      )
      and (
        coalesce(b.block,'')=''
        or v.block is null
        or lower(v.block)=lower(b.block)
      )
      and (
        coalesce(b.district,'')=''
        or v.district is null
        or lower(v.district)=lower(b.district)
      )
    order by
      case when b.preferred_worker_id=v.user_id then 0 else 1 end,
      v.team_size desc,
      v.business_name;
end;
$$;
revoke all on function public.match_booking_workers(uuid) from public,anon;
grant execute on function public.match_booking_workers(uuid) to authenticated;

create or replace function public.assign_booking(p_booking_id uuid,p_provider_id uuid)
returns public.bookings language plpgsql security definer set search_path='' as $$
declare b public.bookings;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;
  if not exists(
    select 1
    from public.vendor_profiles v
    join public.profiles p on p.id=v.user_id
    where v.user_id=p_provider_id
      and v.verification_status='APPROVED'
      and v.is_available
      and p.role in ('VENDOR','PANDIT')
  ) then
    raise exception 'Provider must be approved and currently available';
  end if;
  update public.bookings set
    provider_id=p_provider_id,
    booking_status='ASSIGNED',
    updated_at=now()
    where id=p_booking_id
      and provider_id is null
      and booking_status in ('PENDING','CONFIRMED')
    returning * into b;
  if not found then raise exception 'Booking is no longer available for assignment'; end if;
  return b;
end;
$$;
revoke all on function public.assign_booking(uuid,uuid) from public,anon;
grant execute on function public.assign_booking(uuid,uuid) to authenticated;

create or replace function public.record_verified_booking_payment(
  p_booking_id uuid,
  p_gateway_payment_id text,
  p_gateway_order_id text,
  p_gateway_signature text,
  p_amount numeric,
  p_currency text default 'INR'
) returns public.payments language plpgsql security definer set search_path='' as $$
declare b public.bookings; pay public.payments;
begin
  if p_gateway_payment_id is null or length(p_gateway_payment_id)<3 then raise exception 'Invalid payment ID'; end if;
  if p_amount is null or p_amount<=0 then raise exception 'Invalid verified amount'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  if not found then raise exception 'Booking not found'; end if;
  if round(p_amount,2)<>round(b.total_amount,2) then raise exception 'Paid amount does not match approved quotation'; end if;
  insert into public.payments(
    booking_id,customer_id,amount,currency,gateway_order_id,gateway_payment_id,gateway_signature,status
  ) values (
    b.id,b.customer_id,p_amount,upper(coalesce(p_currency,'INR')),p_gateway_order_id,
    p_gateway_payment_id,p_gateway_signature,'PAID'
  ) on conflict do nothing
  returning * into pay;
  if pay.id is null then
    select * into pay from public.payments
      where booking_id=p_booking_id and gateway_payment_id=p_gateway_payment_id limit 1;
  end if;
  update public.bookings set payment_status='PAID',updated_at=now() where id=p_booking_id;
  return pay;
end;
$$;
revoke all on function public.record_verified_booking_payment(uuid,text,text,text,numeric,text) from public,anon;
grant execute on function public.record_verified_booking_payment(uuid,text,text,text,numeric,text) to service_role;

create or replace function public.create_booking_payout()
returns trigger language plpgsql security definer set search_path='' as $$
declare gross numeric(12,2); commission numeric(12,2); provider_net numeric(12,2);
begin
  if new.payment_status='PAID' and new.payment_status is distinct from old.payment_status and new.provider_id is not null then
    gross:=new.total_amount;
    commission:=round(gross*0.15,2);
    provider_net:=gross-commission;
    insert into public.payout_ledger(
      booking_id,provider_id,gross_amount,platform_commission,provider_payout,status
    ) values (new.id,new.provider_id,gross,commission,provider_net,'PENDING')
    on conflict(booking_id) do update set
      provider_id=excluded.provider_id,gross_amount=excluded.gross_amount,
      platform_commission=excluded.platform_commission,provider_payout=excluded.provider_payout,
      updated_at=now();
  end if;
  return new;
end;
$$;
drop trigger if exists bookings_create_payout on public.bookings;
create trigger bookings_create_payout after update of payment_status on public.bookings
for each row execute procedure public.create_booking_payout();

create or replace function public.review_vendor_application(p_application_id uuid, p_status public.vendor_status, p_rejection_reason text default null)
returns public.vendor_applications language plpgsql security definer set search_path = '' as $$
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
