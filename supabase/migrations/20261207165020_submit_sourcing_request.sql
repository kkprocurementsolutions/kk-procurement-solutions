alter table public.procurement_requests
  drop constraint procurement_requests_status_check,
  add constraint procurement_requests_status_check check (status in ('draft', 'submitted')),
  add constraint procurement_requests_organization_id_id_key unique (organization_id, id);

create table public.procurement_projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  request_id uuid not null unique,
  status text not null default 'intake_review' check (status = 'intake_review'),
  created_at timestamptz not null default now(),
  foreign key (organization_id, request_id)
    references public.procurement_requests (organization_id, id) on delete cascade
);

create index procurement_projects_organization_idx on public.procurement_projects (organization_id);
alter table public.procurement_projects enable row level security;
revoke all on public.procurement_projects from public, anon, authenticated;
grant select on public.procurement_projects to authenticated;

create policy read_organization_projects on public.procurement_projects
for select to authenticated using (
  organization_id in (select organization_id from public.organization_members where user_id = (select auth.uid()))
);

create function procurement_private.submit_sourcing_request(
  target_organization uuid,
  target_request uuid,
  reviewed_at timestamptz,
  authorized_to_share boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.procurement_requests%rowtype;
  project_id uuid;
begin
  if (select auth.uid()) is null
    or coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false)
    or not exists (
      select 1 from public.organization_members
      where organization_id = target_organization and user_id = (select auth.uid()) and role = 'owner'
    ) then
    raise exception 'Request unavailable' using errcode = '42501';
  end if;

  select * into request_row from public.procurement_requests
  where organization_id = target_organization and id = target_request for update;

  if not found then
    raise exception 'Request unavailable' using errcode = '42501';
  end if;

  if request_row.status = 'submitted' then
    select id into strict project_id from public.procurement_projects where request_id = target_request;
    return project_id;
  end if;

  if reviewed_at is distinct from request_row.updated_at then
    raise exception 'Draft changed after review' using errcode = '40001';
  end if;

  if authorized_to_share is distinct from true or exists (
    select 1
    from unnest(array['product_name', 'product_description', 'annual_volume', 'delivery_location']) as required(field)
    where coalesce(request_row.details->>required.field, '') !~ '[^[:space:]]'
  ) then
    raise exception 'Required sourcing information or attestation is missing' using errcode = '22023';
  end if;

  insert into public.procurement_projects (organization_id, request_id)
  values (target_organization, target_request)
  returning id into project_id;

  update public.procurement_requests set status = 'submitted' where id = target_request;
  return project_id;
end;
$$;

revoke all on function procurement_private.submit_sourcing_request(uuid, uuid, timestamptz, boolean) from public, anon, authenticated;
grant usage on schema procurement_private to authenticated;
grant execute on function procurement_private.submit_sourcing_request(uuid, uuid, timestamptz, boolean) to authenticated;

create function public.submit_sourcing_request(
  target_organization uuid,
  target_request uuid,
  reviewed_at timestamptz,
  authorized_to_share boolean
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select procurement_private.submit_sourcing_request(target_organization, target_request, reviewed_at, authorized_to_share);
$$;

revoke all on function public.submit_sourcing_request(uuid, uuid, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.submit_sourcing_request(uuid, uuid, timestamptz, boolean) to authenticated;
