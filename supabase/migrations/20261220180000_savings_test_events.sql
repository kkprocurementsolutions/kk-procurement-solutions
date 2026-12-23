-- Append-only Stripe sandbox observations. Never use receipt order to grant access.
create table public.savings_test_events (
  event_id text primary key check (event_id ~ '^evt_[a-zA-Z0-9_]+$'),
  assessment_id uuid not null references public.savings_test_orders(assessment_id),
  event_type text not null,
  observed_status text not null check (observed_status in ('paid','partial','refunded')),
  refunded_cents integer not null check (refunded_cents between 0 and 29900),
  received_at timestamptz not null default now(),
  check (case observed_status when 'paid' then refunded_cents=0
    when 'partial' then refunded_cents between 1 and 29899 else refunded_cents=29900 end)
);
alter table public.savings_test_events enable row level security;
revoke all on public.savings_test_events from public, anon, authenticated, service_role;
grant select, insert on public.savings_test_events to service_role;
