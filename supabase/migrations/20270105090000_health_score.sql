begin;
create table public.kk_health_requests (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 company text not null check (length(company) between 1 and 120),
 email text not null check (length(email) between 5 and 200 and email=lower(email)),
 answers smallint[] not null check (cardinality(answers)=10 and answers <@ array[0,1,2]::smallint[]),
 score smallint not null check (score between 0 and 100),
 consent_version text not null check (consent_version='review-v1'),
 status text not null default 'New' check (status in ('New','Reviewed','Closed')),
 updated_by uuid,
 reviewed_at timestamptz
);
create unique index kk_health_request_daily on public.kk_health_requests(email, ((created_at at time zone 'UTC')::date));
alter table public.kk_health_requests enable row level security;
revoke all on public.kk_health_requests from public,anon,authenticated;
grant select,insert,update(status,updated_by,reviewed_at) on public.kk_health_requests to service_role;
commit;
