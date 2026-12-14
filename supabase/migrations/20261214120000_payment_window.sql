-- Preserve the original cutoff, including expired synthetic orders.
alter table public.procurement_report_orders add column checkout_until timestamptz;
update public.procurement_report_orders set checkout_until = approved_at + interval '20 hours';
alter table public.procurement_report_orders
  alter column checkout_until set not null,
  alter column checkout_until set default (now() + interval '168 hours');
grant select (checkout_until) on public.procurement_report_orders to authenticated, service_role;

create table public.report_window_reviews (
  order_id uuid references public.procurement_report_orders(id) on delete cascade,
  previous_deadline timestamptz not null,
  next_deadline timestamptz not null,
  reviewer uuid not null,
  reviewed_at timestamptz not null default now(),
  primary key (order_id, previous_deadline)
);
alter table public.report_window_reviews enable row level security;
revoke all on public.report_window_reviews from public, anon, authenticated, service_role;
grant select on public.report_window_reviews to service_role;

-- Staff identity is verified in the server action. Compare the exact window
-- and session reviewed so concurrent changes invalidate stale confirmations.
create function public.reopen_report_window(target uuid, expected timestamptz, prior_session text, actor uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  renewed timestamptz := now() + interval '168 hours';
begin
  if actor is null then return false; end if;
  update public.procurement_report_orders
    set checkout_until = renewed
    where id = target and checkout_until = expected and checkout_until <= now()
      and stripe_session_id is not distinct from prior_session
      and paid_at is null and stripe_event_id is null;
  if not found then return false; end if;
  insert into public.report_window_reviews(order_id,previous_deadline,next_deadline,reviewer)
    values (target,expected,renewed,actor);
  return true;
end $$;
revoke all on function public.reopen_report_window(uuid,timestamptz,text,uuid) from public, anon, authenticated;
grant execute on function public.reopen_report_window(uuid,timestamptz,text,uuid) to service_role;

create or replace view public.staff_intake_queue with (security_barrier=true) as
select p.id, p.organization_id, p.request_id, p.created_at, org.name as workspace, r.details,
  o.approved_scope, o.approved_at, o.stripe_session_id is not null as has_session,
  coalesce(history.messages,'[]'::jsonb) as messages, o.checkout_until, o.id as order_id, o.stripe_session_id
from public.procurement_projects p
join public.organizations org on org.id=p.organization_id
join public.procurement_requests r on r.id=p.request_id and r.organization_id=p.organization_id
left join public.procurement_report_orders o on o.project_id=p.id
left join lateral (
  select jsonb_agg(jsonb_build_object('kind',kind,'body',body,'revision',revision)
    order by revision) as messages from public.intake_messages where project_id=p.id
) history on true
where r.status='submitted' and o.paid_at is null;
revoke all on public.staff_intake_queue from public, anon, authenticated, service_role;
grant select on public.staff_intake_queue to service_role;
