create table if not exists public.provider_service_prices (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.profiles(id) on delete cascade,
  service_id uuid not null references public.services(id),
  price numeric(12,2) not null check (price > 0),
  pricing_unit text not null default 'per_job'
    check (pricing_unit in ('per_job','per_hour','per_day','per_sqft','per_visit')),
  currency char(3) not null default 'INR' check (currency = 'INR'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider_id, service_id, pricing_unit)
);

create table if not exists public.provider_working_hours (
  provider_id uuid not null references public.profiles(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  opens_at time,
  closes_at time,
  is_closed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key(provider_id, weekday),
  check (is_closed or (opens_at is not null and closes_at is not null and closes_at > opens_at))
);

create table if not exists public.provider_unavailability (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.profiles(id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  reason text check (reason is null or length(reason) <= 240),
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index if not exists provider_unavailability_provider_dates_idx
  on public.provider_unavailability(provider_id, starts_on, ends_on);

create table if not exists public.provider_document_expiries (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.profiles(id) on delete cascade,
  document_key text not null check (length(btrim(document_key)) between 2 and 60),
  expires_on date not null,
  updated_at timestamptz not null default now(),
  unique(provider_id, document_key)
);

alter table public.payout_ledger
  add column if not exists payout_request_id uuid;

create table if not exists public.provider_payout_requests (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.profiles(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  status text not null default 'REQUESTED'
    check (status in ('REQUESTED','PROCESSING','PAID','FAILED','ON_HOLD')),
  external_reference text check (external_reference is null or length(external_reference) <= 120),
  operations_note text check (operations_note is null or length(operations_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  settled_at timestamptz
);
create index if not exists provider_payout_requests_provider_idx
  on public.provider_payout_requests(provider_id, created_at desc);
create index if not exists provider_payout_requests_status_idx
  on public.provider_payout_requests(status, created_at);

alter table public.payout_ledger
  drop constraint if exists payout_ledger_payout_request_id_fkey;
alter table public.payout_ledger
  add constraint payout_ledger_payout_request_id_fkey
  foreign key (payout_request_id) references public.provider_payout_requests(id) on delete set null;
create index if not exists payout_ledger_request_idx
  on public.payout_ledger(payout_request_id)
  where payout_request_id is not null;
create index if not exists payout_ledger_provider_eligible_idx
  on public.payout_ledger(provider_id, created_at)
  where status = 'PENDING' and payout_request_id is null;

create table if not exists public.provider_payout_request_items (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.provider_payout_requests(id) on delete cascade,
  payout_ledger_id uuid not null references public.payout_ledger(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique(request_id, payout_ledger_id)
);
create index if not exists provider_payout_request_items_request_idx
  on public.provider_payout_request_items(request_id);

alter table public.provider_service_prices enable row level security;
alter table public.provider_working_hours enable row level security;
alter table public.provider_unavailability enable row level security;
alter table public.provider_document_expiries enable row level security;
alter table public.provider_payout_requests enable row level security;
alter table public.provider_payout_request_items enable row level security;

create policy "active provider service prices read"
  on public.provider_service_prices for select to anon, authenticated
  using (exists (
    select 1 from public.vendor_profiles v
    where v.user_id = provider_id and v.verification_status = 'APPROVED'
  ));
create policy "provider owns service prices"
  on public.provider_service_prices for all to authenticated
  using (provider_id = (select auth.uid()) and exists (
    select 1 from public.vendor_profiles v
    where v.user_id = (select auth.uid()) and v.verification_status = 'APPROVED'
  ))
  with check (provider_id = (select auth.uid()) and exists (
    select 1 from public.vendor_profiles v
    where v.user_id = (select auth.uid()) and v.verification_status = 'APPROVED'
  ));

create policy "active provider working hours read"
  on public.provider_working_hours for select to anon, authenticated
  using (exists (
    select 1 from public.vendor_profiles v
    where v.user_id = provider_id and v.verification_status = 'APPROVED'
  ));
create policy "provider owns working hours"
  on public.provider_working_hours for all to authenticated
  using (provider_id = (select auth.uid()) and exists (
    select 1 from public.vendor_profiles v
    where v.user_id = (select auth.uid()) and v.verification_status = 'APPROVED'
  ))
  with check (provider_id = (select auth.uid()) and exists (
    select 1 from public.vendor_profiles v
    where v.user_id = (select auth.uid()) and v.verification_status = 'APPROVED'
  ));

create policy "provider owns unavailability"
  on public.provider_unavailability for all to authenticated
  using (provider_id = (select auth.uid()) and exists (
    select 1 from public.vendor_profiles v
    where v.user_id = (select auth.uid()) and v.verification_status = 'APPROVED'
  ))
  with check (provider_id = (select auth.uid()) and exists (
    select 1 from public.vendor_profiles v
    where v.user_id = (select auth.uid()) and v.verification_status = 'APPROVED'
  ));

create policy "provider or operations read document expiry"
  on public.provider_document_expiries for select to authenticated
  using (provider_id = (select auth.uid()) or public.is_staff_or_admin());
create policy "provider manages document expiry"
  on public.provider_document_expiries for all to authenticated
  using (provider_id = (select auth.uid()) and exists (
    select 1 from public.vendor_profiles v
    where v.user_id = (select auth.uid()) and v.verification_status = 'APPROVED'
  ))
  with check (provider_id = (select auth.uid()) and exists (
    select 1 from public.vendor_profiles v
    where v.user_id = (select auth.uid()) and v.verification_status = 'APPROVED'
  ));

create policy "provider or operations read payout requests"
  on public.provider_payout_requests for select to authenticated
  using (provider_id = (select auth.uid()) or public.is_staff_or_admin());
create policy "provider or operations read payout request items"
  on public.provider_payout_request_items for select to authenticated
  using (exists (
    select 1 from public.provider_payout_requests r
    where r.id = request_id
      and (r.provider_id = (select auth.uid()) or public.is_staff_or_admin())
  ));

grant select, insert, update, delete on public.provider_service_prices to authenticated;
grant select, insert, update, delete on public.provider_working_hours to authenticated;
grant select, insert, update, delete on public.provider_unavailability to authenticated;
grant select, insert, update, delete on public.provider_document_expiries to authenticated;
grant select on public.provider_payout_requests, public.provider_payout_request_items to authenticated;
grant select on public.provider_service_prices, public.provider_working_hours to anon;

create table if not exists public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete restrict,
  booking_id uuid not null references public.bookings(id) on delete restrict,
  transaction_type text not null check (transaction_type in ('PAYMENT_CAPTURED','REFUND')),
  amount numeric(12,2) not null check (amount > 0),
  currency char(3) not null default 'INR' check (currency = 'INR'),
  occurred_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique(payment_id, transaction_type)
);
create index if not exists financial_transactions_occurred_idx
  on public.financial_transactions(occurred_at, transaction_type);
alter table public.financial_transactions enable row level security;
create policy "admin reads financial transactions"
  on public.financial_transactions for select to authenticated
  using (public.is_admin());
revoke all on public.financial_transactions from anon, authenticated;
grant select on public.financial_transactions to authenticated;

create or replace function public.record_payment_financial_transaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if upper(new.status) = 'PAID' then
      insert into public.financial_transactions(payment_id, booking_id, transaction_type, amount, currency, occurred_at)
      values (new.id, new.booking_id, 'PAYMENT_CAPTURED', new.amount, upper(new.currency), coalesce(new.updated_at, new.created_at, now()))
      on conflict (payment_id, transaction_type) do nothing;
    elsif upper(new.status) = 'REFUNDED' then
      insert into public.financial_transactions(payment_id, booking_id, transaction_type, amount, currency, occurred_at)
      values
        (new.id, new.booking_id, 'PAYMENT_CAPTURED', new.amount, upper(new.currency), coalesce(new.created_at, new.updated_at, now())),
        (new.id, new.booking_id, 'REFUND', new.amount, upper(new.currency), coalesce(new.updated_at, new.created_at, now()))
      on conflict (payment_id, transaction_type) do nothing;
    end if;
    return new;
  end if;

  if upper(new.status) is distinct from upper(old.status) and upper(new.status) = 'PAID' then
    insert into public.financial_transactions(payment_id, booking_id, transaction_type, amount, currency, occurred_at)
    values (new.id, new.booking_id, 'PAYMENT_CAPTURED', new.amount, upper(new.currency), coalesce(new.updated_at, new.created_at, now()))
    on conflict (payment_id, transaction_type) do nothing;
  elsif upper(new.status) is distinct from upper(old.status) and upper(new.status) = 'REFUNDED' then
    insert into public.financial_transactions(payment_id, booking_id, transaction_type, amount, currency, occurred_at)
    values
      (new.id, new.booking_id, 'PAYMENT_CAPTURED', new.amount, upper(new.currency), coalesce(new.created_at, new.updated_at, now())),
      (new.id, new.booking_id, 'REFUND', new.amount, upper(new.currency), coalesce(new.updated_at, new.created_at, now()))
    on conflict (payment_id, transaction_type) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.record_payment_financial_transaction() from public, anon, authenticated;

drop trigger if exists payments_record_financial_transaction on public.payments;
create trigger payments_record_financial_transaction
after insert or update of status on public.payments
for each row execute procedure public.record_payment_financial_transaction();

insert into public.financial_transactions(payment_id, booking_id, transaction_type, amount, currency, occurred_at)
select p.id, p.booking_id, 'PAYMENT_CAPTURED', p.amount, upper(p.currency), coalesce(p.created_at, p.updated_at, now())
from public.payments p
where upper(p.status) in ('PAID','REFUNDED')
on conflict (payment_id, transaction_type) do nothing;

insert into public.financial_transactions(payment_id, booking_id, transaction_type, amount, currency, occurred_at)
select p.id, p.booking_id, 'REFUND', p.amount, upper(p.currency), coalesce(p.updated_at, p.created_at, now())
from public.payments p
where upper(p.status) = 'REFUNDED'
on conflict (payment_id, transaction_type) do nothing;

create or replace function public.provider_payment_history()
returns table (
  booking_id uuid,
  booking_type text,
  amount numeric,
  currency char(3),
  status text,
  payment_date timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare actor uuid := (select auth.uid());
begin
  if actor is null or not exists (
    select 1 from public.vendor_profiles v
    where v.user_id = actor and v.verification_status = 'APPROVED'
  ) then
    raise exception 'Approved provider access required';
  end if;

  return query
    select p.booking_id, b.booking_type, p.amount, p.currency, p.status,
      coalesce(p.updated_at, p.created_at)
    from public.payments p
    join public.bookings b on b.id = p.booking_id
    where b.provider_id = actor
    order by coalesce(p.updated_at, p.created_at) desc
    limit 100;
end;
$$;
revoke all on function public.provider_payment_history() from public, anon;
grant execute on function public.provider_payment_history() to authenticated;

create or replace function public.provider_dashboard_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare actor uuid := (select auth.uid()); summary jsonb;
begin
  if actor is null or not exists (
    select 1 from public.vendor_profiles v
    where v.user_id = actor and v.verification_status = 'APPROVED'
  ) then
    raise exception 'Approved provider access required';
  end if;

  select jsonb_build_object(
    'completedJobs', (
      select count(*) from public.bookings b
      where b.provider_id = actor and b.booking_status = 'COMPLETED'
    ),
    'completedGross', coalesce((
      select sum(b.total_amount) from public.bookings b
      where b.provider_id = actor and b.booking_status = 'COMPLETED'
    ), 0),
    'earnedTotal', coalesce((
      select sum(pl.provider_payout) from public.payout_ledger pl
      where pl.provider_id = actor and pl.status <> 'FAILED'
    ), 0),
    'paidOutTotal', coalesce((
      select sum(pl.provider_payout) from public.payout_ledger pl
      where pl.provider_id = actor and pl.status = 'PAID'
    ), 0),
    'eligiblePayout', coalesce((
      select sum(pl.provider_payout)
      from public.payout_ledger pl
      join public.bookings b on b.id = pl.booking_id
      where pl.provider_id = actor
        and pl.status = 'PENDING'
        and pl.payout_request_id is null
        and b.payment_status = 'PAID'
        and b.booking_status = 'COMPLETED'
    ), 0),
    'averageRating', (
      select round(avg(r.rating)::numeric, 2)
      from public.reviews r where r.provider_id = actor
    )
  ) into summary;
  return summary;
end;
$$;
revoke all on function public.provider_dashboard_summary() from public, anon;
grant execute on function public.provider_dashboard_summary() to authenticated;

create or replace function public.request_provider_payout()
returns public.provider_payout_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  eligible_ids uuid[];
  payout_total numeric(12,2);
  payout_request public.provider_payout_requests;
begin
  if actor is null or not exists (
    select 1 from public.vendor_profiles v
    where v.user_id = actor and v.verification_status = 'APPROVED'
  ) then
    raise exception 'Approved provider access required';
  end if;

  select array_agg(eligible.id), coalesce(sum(eligible.provider_payout), 0)
    into eligible_ids, payout_total
  from (
    select pl.id, pl.provider_payout
    from public.payout_ledger pl
    join public.bookings b on b.id = pl.booking_id
    where pl.provider_id = actor
      and pl.status = 'PENDING'
      and pl.payout_request_id is null
      and b.payment_status = 'PAID'
      and b.booking_status = 'COMPLETED'
    order by pl.created_at
    for update of pl
  ) eligible;

  if coalesce(array_length(eligible_ids, 1), 0) = 0 or payout_total <= 0 then
    raise exception 'There are no completed, eligible payouts to request';
  end if;

  insert into public.provider_payout_requests(provider_id, amount)
  values (actor, payout_total)
  returning * into payout_request;

  insert into public.notifications(recipient_id, type, title, message, data)
  select p.id, 'PAYOUT_REQUESTED', 'Vendor payout requested',
    'A provider submitted a payout request for operations review.',
    jsonb_build_object('payout_request_id', payout_request.id, 'provider_id', actor, 'amount', payout_total)
  from public.profiles p
  where p.role in ('ADMIN','SUPER_ADMIN');

  insert into public.provider_payout_request_items(request_id, payout_ledger_id, amount)
  select payout_request.id, pl.id, pl.provider_payout
  from public.payout_ledger pl
  where pl.id = any(eligible_ids);

  update public.payout_ledger
  set payout_request_id = payout_request.id, status = 'PROCESSING', updated_at = now()
  where id = any(eligible_ids);

  return payout_request;
end;
$$;
revoke all on function public.request_provider_payout() from public, anon;
grant execute on function public.request_provider_payout() to authenticated;

create or replace function public.admin_update_payout_request(
  p_request_id uuid,
  p_status text,
  p_external_reference text default null,
  p_operations_note text default null
)
returns public.provider_payout_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  payout_request public.provider_payout_requests;
  next_status text := upper(btrim(coalesce(p_status, '')));
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;
  if next_status not in ('PROCESSING','PAID','FAILED','ON_HOLD') then
    raise exception 'Invalid payout request status';
  end if;
  if p_external_reference is not null and length(p_external_reference) > 120 then
    raise exception 'External reference is too long';
  end if;
  if p_operations_note is not null and length(p_operations_note) > 500 then
    raise exception 'Operations note is too long';
  end if;

  select * into payout_request
  from public.provider_payout_requests
  where id = p_request_id
  for update;
  if not found then
    raise exception 'Payout request not found';
  end if;
  if payout_request.status in ('PAID','FAILED') then
    raise exception 'A settled payout request cannot be changed';
  end if;
  if next_status = 'PAID'
    and coalesce(nullif(btrim(p_external_reference), ''), payout_request.external_reference) is null then
    raise exception 'An external settlement reference is required before marking a payout paid';
  end if;
  if payout_request.status = 'ON_HOLD' and next_status = 'PROCESSING' then
    null;
  elsif payout_request.status not in ('REQUESTED','PROCESSING','ON_HOLD') then
    raise exception 'Payout request cannot transition from %', payout_request.status;
  end if;

  update public.provider_payout_requests
  set status = next_status,
      external_reference = coalesce(nullif(btrim(p_external_reference), ''), external_reference),
      operations_note = coalesce(nullif(btrim(p_operations_note), ''), operations_note),
      settled_at = case when next_status in ('PAID','FAILED') then now() else null end,
      updated_at = now()
  where id = p_request_id
  returning * into payout_request;

  if next_status = 'PAID' then
    update public.payout_ledger
    set status = 'PAID', paid_at = now(), updated_at = now()
    where payout_request_id = p_request_id;
  elsif next_status = 'FAILED' then
    update public.payout_ledger
    set status = 'PENDING', payout_request_id = null, paid_at = null, updated_at = now()
    where payout_request_id = p_request_id;
  else
    update public.payout_ledger
    set status = 'PROCESSING', updated_at = now()
    where payout_request_id = p_request_id;
  end if;

  return payout_request;
end;
$$;
revoke all on function public.admin_update_payout_request(uuid, text, text, text) from public, anon;
grant execute on function public.admin_update_payout_request(uuid, text, text, text) to authenticated;

create or replace function public.admin_list_payout_requests()
returns table (
  id uuid,
  provider_id uuid,
  provider_name text,
  business_name text,
  amount numeric,
  status text,
  external_reference text,
  operations_note text,
  created_at timestamptz,
  updated_at timestamptz,
  settled_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;
  return query
    select r.id, r.provider_id, p.name, v.business_name, r.amount, r.status,
      r.external_reference, r.operations_note, r.created_at, r.updated_at, r.settled_at
    from public.provider_payout_requests r
    join public.profiles p on p.id = r.provider_id
    left join public.vendor_profiles v on v.user_id = r.provider_id
    order by r.created_at desc
    limit 200;
end;
$$;
revoke all on function public.admin_list_payout_requests() from public, anon;
grant execute on function public.admin_list_payout_requests() to authenticated;

create or replace function public.update_payout_status(
  p_booking_id uuid,
  p_status text
)
returns public.payout_ledger
language plpgsql
security definer
set search_path = ''
as $$
declare payout public.payout_ledger;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;
  if p_status not in ('PENDING','PROCESSING','PAID','FAILED','ON_HOLD') then
    raise exception 'Invalid payout status';
  end if;
  if exists (
    select 1
    from public.payout_ledger pl
    left join public.provider_payout_request_items item on item.payout_ledger_id = pl.id
    where pl.booking_id = p_booking_id
      and (pl.payout_request_id is not null or item.id is not null)
  ) then
    raise exception 'Use the payout request settlement workflow for this ledger entry';
  end if;

  update public.payout_ledger
  set status = p_status,
      paid_at = case when p_status = 'PAID' then now() else paid_at end,
      updated_at = now()
  where booking_id = p_booking_id
  returning * into payout;
  if not found then
    raise exception 'Payout ledger entry not found';
  end if;
  return payout;
end;
$$;
revoke all on function public.update_payout_status(uuid, text) from public, anon;
grant execute on function public.update_payout_status(uuid, text) to authenticated;

create or replace function public.admin_financial_analytics(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
  from_date date := coalesce(p_from, current_date - 29);
  to_date date := coalesce(p_to, current_date);
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;
  if to_date < from_date or to_date > current_date or to_date - from_date > 730 then
    raise exception 'Date range must be valid, no more than 731 days, and cannot be in the future';
  end if;

  select jsonb_build_object(
    'grossMerchandiseValue', coalesce((
      select sum(t.amount) from public.financial_transactions t
      where t.transaction_type = 'PAYMENT_CAPTURED'
        and t.occurred_at::date between from_date and to_date
    ), 0),
    'netPaymentVolume', coalesce((
      select sum(case when t.transaction_type = 'PAYMENT_CAPTURED' then t.amount else -t.amount end)
      from public.financial_transactions t
      where t.occurred_at::date between from_date and to_date
    ), 0),
    'platformRevenue', coalesce((
      select sum(pl.platform_commission)
      from public.payout_ledger pl
      where pl.created_at::date between from_date and to_date
    ), 0),
    'refunds', coalesce((
      select sum(t.amount) from public.financial_transactions t
      where t.transaction_type = 'REFUND'
        and t.occurred_at::date between from_date and to_date
    ), 0),
    'pendingPayments', coalesce((
      select sum(greatest(
        b.total_amount - coalesce((
          select sum(case when t.transaction_type = 'PAYMENT_CAPTURED' then t.amount else -t.amount end)
          from public.financial_transactions t
          where t.booking_id = b.id
        ), 0),
        0
      ))
      from public.bookings b
      where b.payment_status in ('UNPAID','PARTIAL')
        and b.booking_status not in ('CANCELLED','REJECTED')
        and b.created_at::date between from_date and to_date
    ), 0),
    'pendingPaymentCount', (
      select count(*) from public.bookings b
      where b.payment_status in ('UNPAID','PARTIAL')
        and b.booking_status not in ('CANCELLED','REJECTED')
        and b.created_at::date between from_date and to_date
    ),
    'platformCommission', coalesce((
      select sum(pl.platform_commission)
      from public.payout_ledger pl
      where pl.created_at::date between from_date and to_date
    ), 0),
    'vendorPayoutsPaid', coalesce((
      select sum(pl.provider_payout) from public.payout_ledger pl
      where pl.status = 'PAID' and pl.paid_at::date between from_date and to_date
    ), 0),
    'vendorPayoutsPending', coalesce((
      select sum(pl.provider_payout) from public.payout_ledger pl
      where pl.status in ('PENDING','PROCESSING','ON_HOLD')
        and pl.created_at::date between from_date and to_date
    ), 0),
    'bookingConversionRate', coalesce((
      select round(100.0 * count(*) filter (where b.payment_status = 'PAID') / nullif(count(*), 0), 2)
      from public.bookings b
      where b.created_at::date between from_date and to_date
    ), 0),
    'cancellationRate', coalesce((
      select round(100.0 * count(*) filter (where b.booking_status = 'CANCELLED') / nullif(count(*), 0), 2)
      from public.bookings b
      where b.created_at::date between from_date and to_date
    ), 0),
    'dailySales', coalesce((
      select jsonb_agg(jsonb_build_object('period', days.day, 'amount', coalesce(sales.amount, 0)) order by days.day)
      from generate_series(from_date, to_date, interval '1 day') as days(day)
      left join (
        select t.occurred_at::date as day, sum(t.amount) as amount
        from public.financial_transactions t
        where t.transaction_type = 'PAYMENT_CAPTURED'
          and t.occurred_at::date between from_date and to_date
        group by t.occurred_at::date
      ) sales on sales.day = days.day::date
    ), '[]'::jsonb),
    'weeklySales', coalesce((
      select jsonb_agg(jsonb_build_object('period', weeks.week_start, 'amount', coalesce(sales.amount, 0)) order by weeks.week_start)
      from generate_series(date_trunc('week', current_date)::date - 77, date_trunc('week', current_date)::date, interval '7 days') as weeks(week_start)
      left join (
        select date_trunc('week', t.occurred_at)::date as week_start, sum(t.amount) as amount
        from public.financial_transactions t
        where t.transaction_type = 'PAYMENT_CAPTURED'
          and t.occurred_at::date >= current_date - 83
        group by date_trunc('week', t.occurred_at)::date
      ) sales on sales.week_start = weeks.week_start::date
    ), '[]'::jsonb),
    'monthlySales', coalesce((
      select jsonb_agg(jsonb_build_object('period', months.month_start, 'amount', coalesce(sales.amount, 0)) order by months.month_start)
      from generate_series(date_trunc('month', current_date)::date - interval '11 months', date_trunc('month', current_date)::date, interval '1 month') as months(month_start)
      left join (
        select date_trunc('month', t.occurred_at)::date as month_start, sum(t.amount) as amount
        from public.financial_transactions t
        where t.transaction_type = 'PAYMENT_CAPTURED'
          and t.occurred_at::date >= (date_trunc('month', current_date) - interval '11 months')::date
        group by date_trunc('month', t.occurred_at)::date
      ) sales on sales.month_start = months.month_start::date
    ), '[]'::jsonb),
    'vendorPerformance', coalesce((
      select jsonb_agg(jsonb_build_object(
        'providerId', performance.provider_id,
        'businessName', performance.business_name,
        'completedJobs', performance.completed_jobs,
        'grossPayments', performance.gross_payments,
        'averageRating', performance.average_rating
      ) order by performance.completed_jobs desc, performance.gross_payments desc)
      from (
        select b.provider_id, v.business_name,
          count(*) filter (where b.booking_status = 'COMPLETED') as completed_jobs,
          coalesce(sum(payments.paid_amount), 0) as gross_payments,
          round(avg(r.rating)::numeric, 2) as average_rating
        from public.bookings b
        left join public.vendor_profiles v on v.user_id = b.provider_id
        left join (
          select t.booking_id, sum(t.amount) as paid_amount
          from public.financial_transactions t
          where t.transaction_type = 'PAYMENT_CAPTURED'
          group by t.booking_id
        ) payments on payments.booking_id = b.id
        left join public.reviews r on r.booking_id = b.id
        where b.provider_id is not null
          and b.created_at::date between from_date and to_date
        group by b.provider_id, v.business_name
        order by count(*) filter (where b.booking_status = 'COMPLETED') desc
        limit 20
      ) performance
    ), '[]'::jsonb),
    'districtOperations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'district', operations.district,
        'bookings', operations.bookings,
        'completedBookings', operations.completed_bookings,
        'grossPayments', operations.gross_payments
      ) order by operations.bookings desc)
      from (
        select coalesce(nullif(btrim(b.district), ''), 'Unspecified') as district,
          count(*) as bookings,
          count(*) filter (where b.booking_status = 'COMPLETED') as completed_bookings,
          coalesce(sum(payments.paid_amount), 0) as gross_payments
        from public.bookings b
        left join (
          select t.booking_id, sum(t.amount) as paid_amount
          from public.financial_transactions t
          where t.transaction_type = 'PAYMENT_CAPTURED'
          group by t.booking_id
        ) payments on payments.booking_id = b.id
        where b.created_at::date between from_date and to_date
        group by coalesce(nullif(btrim(b.district), ''), 'Unspecified')
        order by count(*) desc
        limit 50
      ) operations
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_financial_analytics(date, date) from public, anon;
grant execute on function public.admin_financial_analytics(date, date) to authenticated;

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
      and (
        b.event_date is null
        or not exists (
          select 1 from public.provider_unavailability u
          where u.provider_id = v.user_id
            and b.event_date between u.starts_on and u.ends_on
        )
      )
      and (
        b.event_date is null
        or not exists (
          select 1 from public.provider_working_hours configured
          where configured.provider_id = v.user_id
        )
        or exists (
          select 1 from public.provider_working_hours hours
          where hours.provider_id = v.user_id
            and hours.weekday = extract(dow from b.event_date)::smallint
            and not hours.is_closed
            and (b.start_time is null or (hours.opens_at <= b.start_time and hours.closes_at >= coalesce(b.end_time, b.start_time)))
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

