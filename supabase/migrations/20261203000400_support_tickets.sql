create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_ref text not null unique default ('SUP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  customer_id uuid references public.profiles(id) on delete set null,
  subject text not null check (length(btrim(subject)) between 4 and 140),
  category text not null check (category in ('BOOKING','PAYMENT','ACCOUNT','PROVIDER','OTHER')),
  priority text not null default 'NORMAL' check (priority in ('LOW','NORMAL','HIGH','URGENT')),
  status text not null default 'OPEN' check (status in ('OPEN','IN_PROGRESS','WAITING_CUSTOMER','RESOLVED','CLOSED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  message text not null check (length(btrim(message)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists support_tickets_customer_updated_idx
  on public.support_tickets (customer_id, updated_at desc);
create index if not exists support_tickets_status_updated_idx
  on public.support_tickets (status, updated_at desc);
create index if not exists support_ticket_messages_ticket_created_idx
  on public.support_ticket_messages (ticket_id, created_at);

alter table public.support_tickets enable row level security;
alter table public.support_ticket_messages enable row level security;
revoke all on public.support_tickets, public.support_ticket_messages from anon, authenticated;
grant select on public.support_tickets, public.support_ticket_messages to authenticated;

drop policy if exists "support ticket owner or operations read" on public.support_tickets;
create policy "support ticket owner or operations read"
  on public.support_tickets
  for select
  to authenticated
  using (customer_id = (select auth.uid()) or public.is_staff_or_admin());

drop policy if exists "support message owner or operations read" on public.support_ticket_messages;
create policy "support message owner or operations read"
  on public.support_ticket_messages
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.support_tickets t
      where t.id = ticket_id
        and (t.customer_id = (select auth.uid()) or public.is_staff_or_admin())
    )
  );

create or replace function public.create_support_ticket(
  p_subject text,
  p_category text,
  p_message text
)
returns public.support_tickets
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  ticket public.support_tickets;
begin
  if actor is null then
    raise exception 'Sign in to create a support ticket';
  end if;
  if length(btrim(coalesce(p_subject, ''))) not between 4 and 140 then
    raise exception 'Subject must be between 4 and 140 characters';
  end if;
  if coalesce(p_category, '') not in ('BOOKING','PAYMENT','ACCOUNT','PROVIDER','OTHER') then
    raise exception 'Invalid support category';
  end if;
  if length(btrim(coalesce(p_message, ''))) not between 10 and 4000 then
    raise exception 'Message must be between 10 and 4,000 characters';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(actor::text));
  if (
    select count(*)
    from public.support_tickets t
    where t.customer_id = actor
      and t.created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'Ticket limit reached. Try again later.';
  end if;

  insert into public.support_tickets (customer_id, subject, category)
  values (actor, btrim(p_subject), p_category)
  returning * into ticket;

  insert into public.support_ticket_messages (ticket_id, sender_id, message)
  values (ticket.id, actor, btrim(p_message));

  return ticket;
end;
$$;

create or replace function public.reply_support_ticket(
  p_ticket_id uuid,
  p_message text
)
returns public.support_ticket_messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  ticket public.support_tickets;
  response public.support_ticket_messages;
  operations_user boolean;
begin
  if actor is null then
    raise exception 'Authentication required';
  end if;
  if length(btrim(coalesce(p_message, ''))) not between 1 and 4000 then
    raise exception 'Message must be between 1 and 4,000 characters';
  end if;

  operations_user := public.is_staff_or_admin();
  select * into ticket
    from public.support_tickets
    where id = p_ticket_id
    for update;
  if not found then
    raise exception 'Support ticket not found';
  end if;
  if ticket.customer_id is distinct from actor and not operations_user then
    raise exception 'Support ticket access denied';
  end if;
  if ticket.status in ('RESOLVED','CLOSED') then
    raise exception 'This ticket is closed';
  end if;
  if (
    select count(*)
    from public.support_ticket_messages m
    where m.sender_id = actor
      and m.created_at > now() - interval '1 minute'
  ) >= 20 then
    raise exception 'Reply limit reached. Try again shortly.';
  end if;

  insert into public.support_ticket_messages (ticket_id, sender_id, message)
  values (ticket.id, actor, btrim(p_message))
  returning * into response;

  update public.support_tickets
    set status = case
      when operations_user then 'WAITING_CUSTOMER'
      when status = 'WAITING_CUSTOMER' then 'IN_PROGRESS'
      else status
    end,
    updated_at = now()
    where id = ticket.id;

  return response;
end;
$$;

create or replace function public.update_support_ticket_status(
  p_ticket_id uuid,
  p_status text
)
returns public.support_tickets
language plpgsql
security definer
set search_path = ''
as $$
declare
  ticket public.support_tickets;
begin
  if (select auth.uid()) is null or not public.is_staff_or_admin() then
    raise exception 'Support operations access required';
  end if;
  if p_status not in ('OPEN','IN_PROGRESS','WAITING_CUSTOMER','RESOLVED','CLOSED') then
    raise exception 'Invalid support status';
  end if;

  update public.support_tickets
    set status = p_status, updated_at = now()
    where id = p_ticket_id
    returning * into ticket;
  if not found then
    raise exception 'Support ticket not found';
  end if;
  return ticket;
end;
$$;

revoke all on function public.create_support_ticket(text, text, text) from public, anon;
revoke all on function public.reply_support_ticket(uuid, text) from public, anon;
revoke all on function public.update_support_ticket_status(uuid, text) from public, anon;
grant execute on function public.create_support_ticket(text, text, text) to authenticated;
grant execute on function public.reply_support_ticket(uuid, text) to authenticated;
grant execute on function public.update_support_ticket_status(uuid, text) to authenticated;
