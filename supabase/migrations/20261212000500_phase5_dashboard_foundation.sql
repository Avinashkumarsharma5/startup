create or replace function public.is_support_agent()
returns boolean
language sql
stable
security definer
set search_path=''
as $$
  select exists (
    select 1 from public.profiles
    where id=(select auth.uid())
      and role::text in ('SUPPORT','STAFF','ADMIN','SUPER_ADMIN')
  );
$$;
revoke all on function public.is_support_agent() from public,anon;
grant execute on function public.is_support_agent() to authenticated;

create or replace function public.is_finance_user()
returns boolean
language sql
stable
security definer
set search_path=''
as $$
  select exists (
    select 1 from public.profiles
    where id=(select auth.uid())
      and role::text in ('FINANCE','ADMIN','SUPER_ADMIN')
  );
$$;
revoke all on function public.is_finance_user() from public,anon;
grant execute on function public.is_finance_user() to authenticated;

create or replace function public.is_content_manager()
returns boolean
language sql
stable
security definer
set search_path=''
as $$
  select exists (
    select 1 from public.profiles
    where id=(select auth.uid())
      and role::text in ('CONTENT_MANAGER','ADMIN','SUPER_ADMIN')
  );
$$;
revoke all on function public.is_content_manager() from public,anon;
grant execute on function public.is_content_manager() to authenticated;

alter table public.support_tickets
  add column if not exists assigned_agent_id uuid references public.profiles(id) on delete set null;
alter table public.support_tickets
  add column if not exists internal_notes text;
create index if not exists support_tickets_assigned_status_idx
  on public.support_tickets(assigned_agent_id,status,updated_at desc);

drop policy if exists "support ticket owner or operations read" on public.support_tickets;
create policy "support ticket owner or operations read"
  on public.support_tickets for select to authenticated
  using (customer_id=(select auth.uid()) or public.is_support_agent());

drop policy if exists "support message owner or operations read" on public.support_ticket_messages;
create policy "support message owner or operations read"
  on public.support_ticket_messages for select to authenticated
  using (
    exists (
      select 1 from public.support_tickets t
      where t.id=ticket_id
        and (t.customer_id=(select auth.uid()) or public.is_support_agent())
    )
  );

create or replace function public.update_support_ticket_status(
  p_ticket_id uuid,
  p_status text
)
returns public.support_tickets
language plpgsql
security definer
set search_path=''
as $$
declare ticket public.support_tickets;
begin
  if (select auth.uid()) is null or not public.is_support_agent() then
    raise exception 'Support operations access required';
  end if;
  if p_status not in ('OPEN','IN_PROGRESS','WAITING_CUSTOMER','RESOLVED','CLOSED') then
    raise exception 'Invalid support status';
  end if;
  update public.support_tickets
    set status=p_status,updated_at=now()
    where id=p_ticket_id
  returning * into ticket;
  if not found then raise exception 'Support ticket not found'; end if;
  return ticket;
end;
$$;
revoke all on function public.update_support_ticket_status(uuid,text) from public,anon;
grant execute on function public.update_support_ticket_status(uuid,text) to authenticated;

create table if not exists public.dashboard_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.dashboard_audit_logs enable row level security;
create policy "audit logs super admin read"
  on public.dashboard_audit_logs for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id=(select auth.uid()) and p.role::text='SUPER_ADMIN'
    )
  );

create table if not exists public.content_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  content text not null default '',
  seo_title text,
  seo_description text,
  status text not null default 'DRAFT'
    check (status in ('DRAFT','PUBLISHED','ARCHIVED')),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.content_pages enable row level security;
create policy "published content pages public"
  on public.content_pages for select to anon,authenticated
  using (status='PUBLISHED' or public.is_content_manager());
create policy "content managers manage pages"
  on public.content_pages for all to authenticated
  using (public.is_content_manager())
  with check (public.is_content_manager());
grant select on public.content_pages to anon,authenticated;
grant insert,update,delete on public.content_pages to authenticated;

create or replace function public.role_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path=''
as $$
declare
  actor uuid := (select auth.uid());
  role_text text;
  result jsonb := '{}'::jsonb;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  select p.role::text into role_text from public.profiles p where p.id=actor;

  if role_text='CUSTOMER' then
    select jsonb_build_object(
      'totalBookings',(select count(*) from public.bookings b where b.customer_id=actor),
      'activeBookings',(select count(*) from public.bookings b where b.customer_id=actor and b.booking_status not in ('COMPLETED','CANCELLED','REJECTED')),
      'completedBookings',(select count(*) from public.bookings b where b.customer_id=actor and b.booking_status='COMPLETED'),
      'cancelledBookings',(select count(*) from public.bookings b where b.customer_id=actor and b.booking_status='CANCELLED'),
      'pendingQuotations',(select count(*) from public.booking_quotations q join public.bookings b on b.id=q.booking_id where b.customer_id=actor and q.status='PENDING')
    ) into result;
  elsif role_text in ('VENDOR','PANDIT') then
    select jsonb_build_object(
      'totalJobs',(select count(*) from public.bookings b where b.provider_id=actor),
      'newRequests',(select count(*) from public.bookings b where b.provider_id=actor and b.booking_status='ASSIGNED'),
      'activeJobs',(select count(*) from public.bookings b where b.provider_id=actor and b.booking_status in ('ACCEPTED','ON_THE_WAY','ARRIVED','IN_PROGRESS')),
      'completedJobs',(select count(*) from public.bookings b where b.provider_id=actor and b.booking_status='COMPLETED')
    ) into result;
  elsif role_text='SUPPORT' or role_text='STAFF' then
    select jsonb_build_object(
      'openTickets',(select count(*) from public.support_tickets t where t.status='OPEN'),
      'inProgressTickets',(select count(*) from public.support_tickets t where t.status='IN_PROGRESS'),
      'waitingCustomerTickets',(select count(*) from public.support_tickets t where t.status='WAITING_CUSTOMER'),
      'resolvedTickets',(select count(*) from public.support_tickets t where t.status='RESOLVED')
    ) into result;
  elsif role_text='FINANCE' then
    select jsonb_build_object(
      'paymentRecords',(select count(*) from public.payments),
      'pendingPayments',(select count(*) from public.payments p where p.status='PENDING'),
      'payoutRecords',(select count(*) from public.payout_ledger)
    ) into result;
  elsif role_text='CONTENT_MANAGER' then
    select jsonb_build_object(
      'draftPages',(select count(*) from public.content_pages c where c.status='DRAFT'),
      'publishedPages',(select count(*) from public.content_pages c where c.status='PUBLISHED'),
      'archivedPages',(select count(*) from public.content_pages c where c.status='ARCHIVED')
    ) into result;
  elsif role_text in ('ADMIN','SUPER_ADMIN') then
    select jsonb_build_object(
      'totalCustomers',(select count(*) from public.profiles p where p.role::text='CUSTOMER'),
      'totalWorkers',(select count(*) from public.profiles p where p.role::text='VENDOR'),
      'totalPandits',(select count(*) from public.profiles p where p.role::text='PANDIT'),
      'activeBookings',(select count(*) from public.bookings b where b.booking_status not in ('COMPLETED','CANCELLED','REJECTED')),
      'openTickets',(select count(*) from public.support_tickets t where t.status not in ('RESOLVED','CLOSED'))
    ) into result;
  else
    result := jsonb_build_object('unknownRole',true);
  end if;
  return result;
end;
$$;
revoke all on function public.role_dashboard_stats() from public,anon;
grant execute on function public.role_dashboard_stats() to authenticated;

create or replace function public.reply_support_ticket(
  p_ticket_id uuid,
  p_message text
)
returns public.support_ticket_messages
language plpgsql
security definer
set search_path=''
as $$
declare
  actor uuid := (select auth.uid());
  ticket public.support_tickets;
  response public.support_ticket_messages;
  operations_user boolean;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  if length(btrim(coalesce(p_message,''))) not between 1 and 4000 then
    raise exception 'Message must be between 1 and 4,000 characters';
  end if;
  operations_user := public.is_support_agent();
  select * into ticket from public.support_tickets where id=p_ticket_id for update;
  if not found then raise exception 'Support ticket not found'; end if;
  if ticket.customer_id is distinct from actor and not operations_user then
    raise exception 'Support ticket access denied';
  end if;
  if ticket.status in ('RESOLVED','CLOSED') then
    raise exception 'This ticket is closed';
  end if;
  insert into public.support_ticket_messages(ticket_id,sender_id,message)
    values(ticket.id,actor,btrim(p_message))
  returning * into response;
  update public.support_tickets
    set status=case
      when operations_user then 'WAITING_CUSTOMER'
      when status='WAITING_CUSTOMER' then 'IN_PROGRESS'
      else status
    end,
    updated_at=now()
    where id=ticket.id;
  return response;
end;
$$;
revoke all on function public.reply_support_ticket(uuid,text) from public,anon;
grant execute on function public.reply_support_ticket(uuid,text) to authenticated;

create or replace function public.finance_dashboard_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path=''
as $$
begin
  if not public.is_finance_user() then
    raise exception 'Finance access required';
  end if;
  return jsonb_build_object(
    'paymentCount',(select count(*) from public.payments),
    'pendingPaymentCount',(select count(*) from public.payments p where p.status='PENDING'),
    'paidPaymentCount',(select count(*) from public.payments p where p.status='PAID'),
    'refundedPaymentCount',(select count(*) from public.payments p where p.status='REFUNDED'),
    'payoutCount',(select count(*) from public.payout_ledger),
    'pendingPayoutCount',(select count(*) from public.payout_ledger pl where pl.status='PENDING')
  );
end;
$$;
revoke all on function public.finance_dashboard_summary() from public,anon;
grant execute on function public.finance_dashboard_summary() to authenticated;
