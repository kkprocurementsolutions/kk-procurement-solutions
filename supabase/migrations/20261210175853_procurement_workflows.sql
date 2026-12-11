alter table public.procurement_report_orders
  add column research_workflow jsonb,
  add constraint report_order_workflow_state check (
    research_workflow is null or (
      paid_at is not null
      and fulfillment_status in ('in_progress', 'delivered')
      and jsonb_typeof(research_workflow) = 'object'
      and (fulfillment_status <> 'delivered'
        or coalesce(research_workflow #>> '{quality,status}', '') = 'approved')
      and octet_length(research_workflow::text) <= 96000
    )
  );

grant select (research_workflow), update (research_workflow)
  on public.procurement_report_orders to service_role;
