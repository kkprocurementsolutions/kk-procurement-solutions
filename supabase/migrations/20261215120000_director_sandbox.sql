-- The existing order is the project key. Keep the working record out of customer grants.
alter table public.procurement_report_orders add column director_plan jsonb;
revoke all (director_plan) on public.procurement_report_orders from public, anon, authenticated;
grant select (director_plan), update (director_plan) on public.procurement_report_orders to service_role;

create view public.director_sandbox_inputs with (security_barrier = true) as
select o.id order_id, r.details - 'target_pricing' as brief
from public.procurement_report_orders o
join public.procurement_projects p on p.id=o.project_id and p.organization_id=o.organization_id
join public.procurement_requests r on r.id=p.request_id and r.organization_id=p.organization_id
where r.status='submitted' and o.paid_at is not null and left(o.stripe_session_id,8)='cs_test_';
revoke all on public.director_sandbox_inputs from public, anon, authenticated;
grant select on public.director_sandbox_inputs to service_role;

-- Enrolled orders retain their gates even if the application flag is later switched off.
create function public.guard_director_plan() returns trigger language plpgsql set search_path='' as $$
begin
  if new.director_plan is distinct from old.director_plan then
    if new.director_plan is null or new.paid_at is null or
       left(new.stripe_session_id,8) is distinct from 'cs_test_' or
       new.refund_status is not null or new.manual_refund_status is not null or
       old.fulfillment_status='delivered' or
       (old.director_plan is null and old.research_workflow is not null) or
       jsonb_typeof(new.director_plan) <> 'object' or octet_length(new.director_plan::text)>100000 or
       (new.director_plan->>'revision')::int is distinct from coalesce((old.director_plan->>'revision')::int,0)+1
    then raise exception 'Invalid director update'; end if;
  end if;
  if new.director_plan is null or old.fulfillment_status='delivered' then return new; end if;
  if (new.research_workflow is distinct from old.research_workflow or
      new.research_draft is distinct from old.research_draft or new.fulfillment_status='delivered')
     and (new.director_plan#>>'{approval,by}' is null or new.refund_status is not null or new.manual_refund_status is not null)
  then raise exception 'Director approval required'; end if;
  if new.fulfillment_status='delivered' and (
    old.research_workflow->>'runId' is null or
    new.research_workflow->>'runId' is distinct from old.research_workflow->>'runId' or
    new.director_plan#>>'{review,runId}' is distinct from old.research_workflow->>'runId' or
    new.research_workflow#>>'{quality,status}' is distinct from 'approved')
  then raise exception 'Review the current evidence before publishing'; end if;
  return new;
end $$;
revoke all on function public.guard_director_plan() from public, anon, authenticated;
create trigger guard_director before update on public.procurement_report_orders
for each row when (old.director_plan is not null or new.director_plan is not null)
execute function public.guard_director_plan();
