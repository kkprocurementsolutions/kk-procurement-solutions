begin;
create view public.paid_report_specs with (security_barrier=true) as
select o.id as order_id, r.details->>'materials' as materials, r.details->>'order_quantities' as order_quantities
from public.procurement_report_orders o
join public.procurement_projects p on p.id=o.project_id and p.organization_id=o.organization_id
join public.procurement_requests r on r.id=p.request_id and r.organization_id=o.organization_id
where o.paid_at is not null and o.refund_status is null and coalesce(o.manual_refund_status,'partial')='partial' and r.status='submitted';
revoke all on public.paid_report_specs from public,anon,authenticated,service_role;
grant select on public.paid_report_specs to service_role;
commit;
