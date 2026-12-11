alter table public.procurement_report_orders
  add column research_draft text,
  add constraint report_order_research_draft_state check (
    research_draft is null or (
      fulfillment_status in ('in_progress', 'delivered')
      and paid_at is not null
      and char_length(btrim(research_draft, E' \t\n\r')) between 1 and 60000
    )
  );

grant select (research_draft), update (research_draft)
  on public.procurement_report_orders to service_role;

-- The server can read the four research fields only for paid, submitted requests.
create view public.paid_order_research_inputs with (security_barrier = true) as
select o.id as order_id,
       o.approved_scope,
       r.details->>'product_name' as product_name,
       r.details->>'product_description' as product_description,
       r.details->>'annual_volume' as annual_volume,
       r.details->>'delivery_location' as delivery_location
from public.procurement_report_orders o
join public.procurement_projects p on p.id = o.project_id and p.organization_id = o.organization_id
join public.procurement_requests r on r.id = p.request_id and r.organization_id = p.organization_id
where o.paid_at is not null and r.status = 'submitted';

revoke all on public.paid_order_research_inputs from public, anon, authenticated, service_role;
grant select on public.paid_order_research_inputs to service_role;
