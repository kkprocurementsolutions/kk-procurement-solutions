create table public.procurement_rfqs (
  id uuid primary key default gen_random_uuid(),
  revision uuid not null default gen_random_uuid(),
  order_id uuid not null references public.procurement_report_orders(id) on delete cascade,
  citation text not null,
  supplier_name text not null,
  recipient text not null check (char_length(recipient) between 3 and 254),
  subject text not null check (char_length(btrim(subject)) between 1 and 200),
  body text not null check (char_length(btrim(body)) between 1 and 12000),
  status text not null default 'draft' check (status in ('draft','approved','sending','send_review','sent','responded')),
  created_at timestamptz not null default now(),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  sent_at timestamptz,
  send_mode text check (send_mode in ('sandbox','live')),
  provider_id text,
  response_text text check (char_length(btrim(response_text)) between 1 and 12000),
  responded_at timestamptz,
  unique (order_id, citation),
  check (status = 'draft' or (approved_at is not null and approved_by is not null)),
  check (status not in ('sent','responded') or (sent_at is not null and send_mode is not null and
    (send_mode = 'sandbox' or provider_id is not null))),
  check (status <> 'responded' or (responded_at is not null and response_text is not null))
);

alter table public.procurement_rfqs enable row level security;
revoke all on public.procurement_rfqs from public, anon, authenticated, service_role;
grant select, insert, update on public.procurement_rfqs to service_role;
