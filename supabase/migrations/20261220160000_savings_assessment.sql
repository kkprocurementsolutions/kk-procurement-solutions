-- Sandbox intake only. No checkout, sourcing requests, or payment triggers.
create table public.savings_assessments (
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
create unique index savings_open_request on public.savings_assessments(organization_id) where status <> 'approved';
alter table public.savings_assessments enable row level security;
revoke all on public.savings_assessments from public, anon, authenticated;
grant select on public.savings_assessments to authenticated;
grant select, insert, update on public.savings_assessments to service_role;
create policy savings_owner on public.savings_assessments for select to authenticated
using (created_by = (select auth.uid()) and exists (
  select 1 from public.organizations o where o.id = organization_id and o.owner_id = (select auth.uid())
));
