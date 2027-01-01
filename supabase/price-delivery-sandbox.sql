begin;
alter table public.kk_price_test add column report jsonb, add column published_at timestamptz, add column publisher uuid references auth.users(id), add column refunded integer not null default 0 check (refunded between 0 and 14900), add column intent text unique, add constraint price_publication check ((report is null and published_at is null and publisher is null) or (report is not null and published_at is not null and publisher is not null and publisher<>buyer and paid_at is not null));
grant update(report,published_at,publisher,refunded,intent) on public.kk_price_test to service_role;
commit;
