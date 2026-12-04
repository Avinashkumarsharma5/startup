create table if not exists public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  gateway_order_id text not null unique,
  booking_id uuid not null references public.bookings(id) on delete restrict,
  quotation_id uuid not null references public.booking_quotations(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  currency char(3) not null default 'INR' check (currency = 'INR'),
  status text not null default 'CREATED' check (status in ('CREATED','PAID','FAILED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_orders_booking_quote_unique unique (booking_id, quotation_id)
);

create index if not exists payment_orders_customer_created_idx
  on public.payment_orders (customer_id, created_at desc);

alter table public.payment_orders enable row level security;
revoke all on public.payment_orders from anon, authenticated;
grant select on public.payment_orders to authenticated;

drop policy if exists "payment order parties or operations read" on public.payment_orders;
create policy "payment order parties or operations read"
  on public.payment_orders
  for select
  to authenticated
  using (customer_id = (select auth.uid()) or public.is_staff_or_admin());

alter table public.payment_events
  add column if not exists gateway_event_id text;

create unique index if not exists payment_events_provider_event_uidx
  on public.payment_events (provider, gateway_event_id)
  where gateway_event_id is not null;

create or replace function public.record_verified_booking_payment(
  p_booking_id uuid,
  p_gateway_payment_id text,
  p_gateway_order_id text,
  p_gateway_signature text,
  p_amount numeric,
  p_currency text default 'INR'
)
returns public.payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  q public.booking_quotations;
  gateway_order public.payment_orders;
  pay public.payments;
begin
  if p_gateway_payment_id is null or length(p_gateway_payment_id) < 3
     or p_gateway_order_id is null or length(p_gateway_order_id) < 3 then
    raise exception 'Invalid gateway payment or order ID';
  end if;
  if p_amount is null or p_amount <= 0 or upper(coalesce(p_currency, '')) <> 'INR' then
    raise exception 'Invalid payment amount or currency';
  end if;

  select * into gateway_order
    from public.payment_orders
    where gateway_order_id = p_gateway_order_id
    for update;
  if not found then
    raise exception 'Payment order was not created for this booking';
  end if;
  if gateway_order.booking_id <> p_booking_id
     or round(gateway_order.amount, 2) <> round(p_amount, 2)
     or gateway_order.currency <> upper(p_currency) then
    raise exception 'Payment order does not match the booking amount';
  end if;

  select * into b
    from public.bookings
    where id = p_booking_id
    for update;
  if not found or b.customer_id <> gateway_order.customer_id then
    raise exception 'Booking customer does not match the payment order';
  end if;
  if round(b.total_amount, 2) <> round(p_amount, 2) then
    raise exception 'Paid amount does not match the booking total';
  end if;

  select * into q
    from public.booking_quotations
    where id = gateway_order.quotation_id
      and booking_id = p_booking_id
    for update;
  if not found or q.status <> 'APPROVED' or round(q.amount, 2) <> round(p_amount, 2) then
    raise exception 'Approved quotation does not match the payment order';
  end if;
  if b.provider_id is null or q.provider_id <> b.provider_id then
    raise exception 'Quotation provider does not match the assigned booking provider';
  end if;

  select * into pay
    from public.payments
    where gateway_payment_id = p_gateway_payment_id
    limit 1;
  if found then
    if pay.booking_id <> p_booking_id
       or pay.gateway_order_id <> p_gateway_order_id
       or round(pay.amount, 2) <> round(p_amount, 2) then
      raise exception 'Gateway payment is already linked to a different booking';
    end if;
    update public.bookings
      set payment_status = 'PAID', updated_at = now()
      where id = p_booking_id
        and payment_status <> 'PAID';
    update public.payment_orders
      set status = 'PAID', updated_at = now()
      where id = gateway_order.id;
    return pay;
  end if;

  if gateway_order.status <> 'CREATED' or b.payment_status = 'PAID' then
    raise exception 'Booking or payment order is no longer payable';
  end if;

  insert into public.payments(
    booking_id, customer_id, amount, currency, gateway_order_id,
    gateway_payment_id, gateway_signature, status
  )
  values (
    b.id, b.customer_id, p_amount, upper(p_currency), p_gateway_order_id,
    p_gateway_payment_id, p_gateway_signature, 'PAID'
  )
  returning * into pay;

  update public.payment_orders
    set status = 'PAID', updated_at = now()
    where id = gateway_order.id;
  update public.bookings
    set payment_status = 'PAID', updated_at = now()
    where id = p_booking_id;

  return pay;
end;
$$;

revoke all on function public.record_verified_booking_payment(uuid, text, text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.record_verified_booking_payment(uuid, text, text, text, numeric, text) to service_role;
