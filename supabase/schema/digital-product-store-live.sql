begin;

create table public.digital_product_live_orders (
  session_id text primary key check (session_id ~ '^cs_live_[A-Za-z0-9]{16,180}$'),
  payment_intent_id text not null unique,
  product_slug text not null check (product_slug in (
    'rfq-supplier-comparison', 'procurement-savings-tracker',
    'advanced-landed-cost-calculator'
  )),
  amount_cents integer not null check (
    (product_slug = 'rfq-supplier-comparison' and amount_cents = 5900) or
    (product_slug = 'procurement-savings-tracker' and amount_cents = 4900) or
    (product_slug = 'advanced-landed-cost-calculator' and amount_cents = 3900)
  ),
  currency text not null check (currency = 'usd'),
  source text not null check (source in ('store', 'free-calculator')),
  buyer_email text not null,
  license_version text not null,
  product_release text not null,
  checkout_hash text not null check (checkout_hash ~ '^[a-f0-9]{64}$'),
  paid_at timestamptz not null default now(),
  confirmation_sent_at timestamptz
);

alter table public.digital_product_live_orders enable row level security;
revoke all on table public.digital_product_live_orders from public, anon, authenticated;
grant select, insert, update on table public.digital_product_live_orders to service_role;
create index digital_product_live_orders_paid_at_idx on public.digital_product_live_orders (paid_at);

create table public.digital_product_live_revocations (
  payment_intent_id text primary key,
  revoked_at timestamptz not null default now()
);

alter table public.digital_product_live_revocations enable row level security;
revoke all on table public.digital_product_live_revocations from public, anon, authenticated;
grant select, insert on table public.digital_product_live_revocations to service_role;

create view public.digital_product_live_order_status with (security_invoker = true) as
select o.*, r.revoked_at
from public.digital_product_live_orders o
left join public.digital_product_live_revocations r using (payment_intent_id);

revoke all on public.digital_product_live_order_status from public, anon, authenticated;
grant select on public.digital_product_live_order_status to service_role;

commit;
