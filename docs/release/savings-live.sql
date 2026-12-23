-- Review only. Separate from automated migration discovery.
begin;
create table public.savings_live_assessments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  created_by uuid not null references auth.users(id),
  price_cents integer not null default 29900 check (price_cents = 29900),
  brief jsonb not null check (jsonb_typeof(brief)='object' and octet_length(brief::text) <= 200000),
  status text not null default 'draft' check (status in ('draft','submitted','clarify','approved')),
  revision integer not null default 1,
  reviewer uuid references auth.users(id),
  feedback text check (length(feedback) between 10 and 800),
  updated_at timestamptz not null default now(),
  check (status not in ('approved','clarify') or (feedback is not null and reviewer is not null))
);
create unique index savings_live_open_request on public.savings_live_assessments(organization_id) where status <> 'approved';
alter table public.savings_live_assessments enable row level security;
revoke all on public.savings_live_assessments from public, anon, authenticated, service_role;
grant select on public.savings_live_assessments to authenticated;
grant select, insert, update on public.savings_live_assessments to service_role;
create policy savings_owner on public.savings_live_assessments for select to authenticated
using (created_by = (select auth.uid()) and exists (
  select 1 from public.organizations o where o.id = organization_id and o.owner_id = (select auth.uid())
));
create table public.savings_live_orders (
  assessment_id uuid primary key references public.savings_live_assessments(id),
  session_id text unique not null check (session_id like 'cs\_live\_%'),
  report text check (length(report) between 80 and 15000),
  published_at timestamptz,
  published_by uuid references auth.users(id),
  check ((report is null) = (published_at is null) and (report is null) = (published_by is null))
);
alter table public.savings_live_orders enable row level security;
revoke all on public.savings_live_orders from public, anon, authenticated, service_role;
grant select, insert on public.savings_live_orders to service_role;
grant update (report,published_at,published_by) on public.savings_live_orders to service_role;
create table public.savings_live_events (
  event_id text primary key check (event_id ~ '^evt_[a-zA-Z0-9_]+$'),
  assessment_id uuid not null references public.savings_live_orders(assessment_id),
  event_type text not null,
  observed_status text not null check (observed_status in ('paid','partial','refunded')),
  refunded_cents integer not null check (refunded_cents between 0 and 29900),
  received_at timestamptz not null default now(),
  check (case observed_status when 'paid' then refunded_cents=0
    when 'partial' then refunded_cents between 1 and 29899 else refunded_cents=29900 end)
);
alter table public.savings_live_events enable row level security;
revoke all on public.savings_live_events from public, anon, authenticated, service_role;
grant select, insert on public.savings_live_events to service_role;
-- Scope approval freezes the brief and review note for fulfillment.
create function public.savings_live_freeze_approval() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  raise exception 'Approved assessments are immutable' using errcode = '23514';
end;
$$;
revoke all on function public.savings_live_freeze_approval() from public, anon, authenticated, service_role;
create trigger savings_freeze_approval before update on public.savings_live_assessments
for each row when (old.status = 'approved')
execute function public.savings_live_freeze_approval();
commit;
