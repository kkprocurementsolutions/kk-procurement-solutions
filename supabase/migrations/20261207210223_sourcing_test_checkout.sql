alter table public.procurement_projects
  add constraint procurement_projects_organization_id_id_key unique (organization_id, id);

create table public.procurement_report_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  project_id uuid not null unique,
  approved_scope text not null check (char_length(btrim(approved_scope)) between 10 and 3000),
  approved_at timestamptz not null default now(),
  amount_cents integer not null default 19900 check (amount_cents = 19900),
  currency text not null default 'usd' check (currency = 'usd'),
  stripe_session_id text unique check (left(stripe_session_id, 8) = 'cs_test_'),
  stripe_event_id text unique,
  paid_at timestamptz,
  check ((paid_at is null and stripe_event_id is null)
      or (paid_at is not null and stripe_event_id is not null and stripe_session_id is not null)),
  foreign key (organization_id, project_id)
    references public.procurement_projects (organization_id, id) on delete cascade
);

create index procurement_report_orders_organization_idx on public.procurement_report_orders (organization_id);
alter table public.procurement_report_orders enable row level security;
revoke all on public.procurement_report_orders from public, anon, authenticated, service_role;
grant select (id, organization_id, project_id, approved_scope, approved_at, amount_cents, currency, paid_at, stripe_session_id)
  on public.procurement_report_orders to authenticated;
grant select, update (stripe_session_id, stripe_event_id, paid_at)
  on public.procurement_report_orders to service_role;

create policy read_own_report_checkout on public.procurement_report_orders
for select to authenticated using (
  organization_id in (
    select organization_id from public.organization_members
    where user_id = (select auth.uid()) and role = 'owner'
  )
);
