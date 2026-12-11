alter table public.procurement_report_orders
  drop constraint procurement_report_orders_stripe_session_id_check,
  add constraint procurement_report_orders_stripe_session_id_check
    check (stripe_session_id ~ '^cs_(test|live)_[A-Za-z0-9_]+$'),
  add column manual_refund_status text,
  add column manual_refund_cents integer not null default 0,
  add column manual_refund_event_created bigint,
  add constraint report_order_manual_refund_valid check (
    manual_refund_cents between 0 and amount_cents
    and (manual_refund_status is null or (
      paid_at is not null and manual_refund_event_created is not null
      and (
        (manual_refund_status = 'pending' and manual_refund_cents < amount_cents)
        or (manual_refund_status = 'partial' and manual_refund_cents > 0 and manual_refund_cents < amount_cents)
        or (manual_refund_status = 'succeeded' and manual_refund_cents = amount_cents)
      )
    ))
  );

grant select (manual_refund_status, manual_refund_cents) on public.procurement_report_orders to authenticated;
grant update (manual_refund_status, manual_refund_cents, manual_refund_event_created)
  on public.procurement_report_orders to service_role;
