alter table public.procurement_report_orders
  add column fulfillment_status text not null default 'queued',
  add column report_text text,
  add column report_delivered_at timestamptz,
  add constraint report_order_fulfillment_state check (
    (fulfillment_status = 'queued' and report_text is null and report_delivered_at is null)
    or (
      paid_at is not null and (
        (fulfillment_status = 'in_progress' and report_text is null and report_delivered_at is null)
        or (fulfillment_status = 'delivered'
          and report_text is not null and char_length(btrim(report_text, E' \t\n\r')) between 1 and 60000
          and report_delivered_at >= paid_at and report_delivered_at is not null)
      )
    )
  );

grant select (fulfillment_status, report_text, report_delivered_at)
  on public.procurement_report_orders to authenticated;
