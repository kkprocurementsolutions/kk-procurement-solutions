-- Only the server may read these fields, even after a full refund.
create table public.savings_test_orders (
  assessment_id uuid primary key references public.savings_assessments(id),
  session_id text unique not null check (session_id like 'cs\_test\_%'),
  report text check (length(report) between 80 and 15000),
  published_at timestamptz,
  published_by uuid references auth.users(id),
  check ((report is null) = (published_at is null) and (report is null) = (published_by is null))
);
alter table public.savings_test_orders enable row level security;
revoke all on public.savings_test_orders from public, anon, authenticated;
grant select, insert on public.savings_test_orders to service_role;
grant update (report,published_at,published_by) on public.savings_test_orders to service_role;
