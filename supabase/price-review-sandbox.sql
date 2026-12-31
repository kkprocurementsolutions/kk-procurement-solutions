-- Apply only to the isolated test database after the portal migrations.
begin;
create table public.kk_price_test (
 id uuid primary key default gen_random_uuid(),
 org uuid not null references public.organizations(id),
 buyer uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 brief jsonb not null,
 reviewer uuid references auth.users(id),
 approved_at timestamptz,
 attempt integer not null default 0,
 session_id text unique check (session_id like 'cs\_test\_%'),
 paid_at timestamptz,
 check ((approved_at is null)=(reviewer is null)),
 check (session_id is null or approved_at is not null),
 check (paid_at is null or session_id is not null)
);
alter table public.kk_price_test enable row level security;
revoke all on public.kk_price_test from public,anon,authenticated,service_role;
grant select,insert,update(reviewer,approved_at,attempt,session_id,paid_at) on public.kk_price_test to service_role;
commit;
