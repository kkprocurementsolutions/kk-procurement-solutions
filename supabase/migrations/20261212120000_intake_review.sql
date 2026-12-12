-- Only server actions can write decisions. Customers see messages, never actor IDs.
create table public.intake_messages (
  project_id uuid references public.procurement_projects(id) on delete cascade,
  revision integer not null check (revision > 0),
  kind text not null check (kind in ('question','reply','approve')),
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  actor uuid not null,
  created_at timestamptz not null default now(),
  primary key (project_id, revision)
);
alter table public.intake_messages enable row level security;
revoke all on public.intake_messages from public, anon, authenticated, service_role;
grant select(project_id, revision, kind, body, created_at) on public.intake_messages to authenticated;
create policy owner_messages on public.intake_messages for select to authenticated
using (exists (select 1 from public.procurement_projects p
  join public.organization_members m on m.organization_id=p.organization_id
  where p.id=intake_messages.project_id and m.role='owner' and m.user_id=(select auth.uid())));

-- Restrict privileged reads to submitted projects awaiting review or payment.
create view public.staff_intake_queue with (security_barrier=true) as
select p.id, p.organization_id, p.request_id, p.created_at, org.name as workspace, r.details,
  o.approved_scope, o.approved_at, o.stripe_session_id is not null as has_session,
  coalesce(history.messages,'[]'::jsonb) as messages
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

create function public.record_intake_decision(target uuid, expected integer, decision text, content text, actor_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  workspace_id uuid;
  previous public.intake_messages%rowtype;
  message text := btrim(content, E' \t\r\n');
begin
  if decision is null or decision not in ('question','reply','approve') or actor_id is null
    or message is null or char_length(message) not between 1 and 3000
    or (decision='approve' and char_length(message)<10) then return false; end if;
  select p.organization_id into workspace_id from public.procurement_projects p
    join public.procurement_requests r on r.id=p.request_id and r.organization_id=p.organization_id
    where p.id=target and r.status='submitted' and p.status='intake_review' for update of p;
  if not found or exists(select 1 from public.procurement_report_orders where project_id=target)
    then return false; end if;
  select * into previous from public.intake_messages where project_id=target order by revision desc limit 1;
  if expected is distinct from coalesce(previous.revision,0) then return false; end if;
  if decision='reply' then
    if previous.kind is distinct from 'question' or not exists(
      select 1 from public.organization_members where organization_id=workspace_id
        and user_id=actor_id and role='owner') then return false; end if;
  elsif previous.kind='question' then return false;
  elsif decision='approve' then
    insert into public.procurement_report_orders(organization_id,project_id,approved_scope)
      values (workspace_id,target,message) on conflict(project_id) do nothing;
    if not found then return false; end if;
  end if;
  insert into public.intake_messages(project_id,revision,kind,body,actor)
    values(target,expected+1,decision,message,actor_id);
  return true;
end $$;
revoke all on function public.record_intake_decision(uuid,integer,text,text,uuid) from public,anon,authenticated;
grant execute on function public.record_intake_decision(uuid,integer,text,text,uuid) to service_role;
