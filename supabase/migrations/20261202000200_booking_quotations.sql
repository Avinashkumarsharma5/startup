create table if not exists public.booking_quotations (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  provider_id uuid not null references public.profiles(id),
  amount numeric(12,2) not null check (amount > 0),
  items jsonb not null default '[]'::jsonb,
  notes text,
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED','EXPIRED')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index booking_quotations_booking_idx on public.booking_quotations(booking_id, created_at desc);

alter table public.booking_quotations enable row level security;

create policy "quotation booking parties read" on public.booking_quotations
for select to authenticated using (
  exists (
    select 1 from public.bookings b
    where b.id=booking_id
      and (b.customer_id=(select auth.uid()) or b.provider_id=(select auth.uid()) or public.is_staff_or_admin())
  )
);

create or replace function public.submit_booking_quotation(
  p_booking_id uuid,
  p_amount numeric,
  p_items jsonb default '[]'::jsonb,
  p_notes text default null
) returns public.booking_quotations language plpgsql security definer set search_path='' as $$
declare q public.booking_quotations; b public.bookings;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 then raise exception 'Invalid quotation amount'; end if;
  if jsonb_typeof(p_items) <> 'array' then raise exception 'Quotation items must be an array'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  if not found then raise exception 'Booking not found'; end if;
  if not public.is_admin() and b.provider_id <> (select auth.uid()) then
    raise exception 'Only the assigned provider or administrator can submit a quotation';
  end if;
  if b.booking_status in ('COMPLETED','CANCELLED','REJECTED') then raise exception 'Booking is closed'; end if;
  update public.booking_quotations set status='EXPIRED', updated_at=now()
    where booking_id=p_booking_id and status='PENDING';
  insert into public.booking_quotations(
    booking_id,provider_id,amount,items,notes,status,expires_at
  ) values (
    p_booking_id,coalesce(b.provider_id,(select auth.uid())),
    p_amount,p_items,coalesce(p_notes,''),'PENDING',now()+interval '7 days'
  ) returning * into q;
  update public.bookings
    set subtotal=p_amount,total_amount=p_amount,updated_at=now()
    where id=p_booking_id;
  return q;
end;
$$;
revoke all on function public.submit_booking_quotation(uuid,numeric,jsonb,text) from public,anon;
grant execute on function public.submit_booking_quotation(uuid,numeric,jsonb,text) to authenticated;

create or replace function public.approve_booking_quotation(p_quote_id uuid)
returns public.booking_quotations language plpgsql security definer set search_path='' as $$
declare q public.booking_quotations;
begin
  select q0.* into q
    from public.booking_quotations q0
    join public.bookings b on b.id=q0.booking_id
    where q0.id=p_quote_id and b.customer_id=(select auth.uid())
    for update;
  if not found then raise exception 'Quotation not found or customer access denied'; end if;
  if q.status <> 'PENDING' then raise exception 'Quotation is no longer pending'; end if;
  if q.expires_at is not null and q.expires_at < now() then
    update public.booking_quotations set status='EXPIRED',updated_at=now() where id=q.id returning * into q;
    return q;
  end if;
  update public.booking_quotations set status='APPROVED',updated_at=now() where id=q.id returning * into q;
  update public.bookings set
    subtotal=q.amount,total_amount=q.amount,payment_status='UNPAID',updated_at=now()
    where id=q.booking_id;
  return q;
end;
$$;
revoke all on function public.approve_booking_quotation(uuid) from public,anon;
grant execute on function public.approve_booking_quotation(uuid) to authenticated;

create or replace function public.reject_booking_quotation(p_quote_id uuid)
returns public.booking_quotations language plpgsql security definer set search_path='' as $$
declare q public.booking_quotations;
begin
  select q0.* into q
    from public.booking_quotations q0
    join public.bookings b on b.id=q0.booking_id
    where q0.id=p_quote_id and b.customer_id=(select auth.uid())
    for update;
  if not found then raise exception 'Quotation not found or customer access denied'; end if;
  if q.status <> 'PENDING' then raise exception 'Quotation is no longer pending'; end if;
  update public.booking_quotations set status='REJECTED',updated_at=now() where id=q.id returning * into q;
  return q;
end;
$$;
revoke all on function public.reject_booking_quotation(uuid) from public,anon;
grant execute on function public.reject_booking_quotation(uuid) to authenticated;
