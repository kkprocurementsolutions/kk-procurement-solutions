create schema if not exists procurement_private;
revoke all on schema procurement_private from public, anon, authenticated;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  created_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role = 'owner'),
  primary key (organization_id, user_id)
);
create index organization_members_user_idx on public.organization_members(user_id, organization_id);

create function procurement_private.add_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is distinct from new.owner_id
     or not exists (select 1 from auth.users where id = new.owner_id and email_confirmed_at is not null) then
    raise exception 'A verified account is required' using errcode = '42501';
  end if;
  insert into public.organization_members (organization_id, user_id, role)
  values (new.id, new.owner_id, 'owner');
  return new;
end;
$$;

revoke all on function procurement_private.add_owner_membership() from public, anon, authenticated;
create trigger add_owner_membership after insert on public.organizations
for each row execute function procurement_private.add_owner_membership();

create function procurement_private.valid_intake(details jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(details) <> 'object' then false
    else not exists (
      select 1
      from jsonb_each(details) as field(name, value)
      left join (values
        ('product_name', 160), ('product_category', 160),
        ('product_description', 3000), ('materials', 1000),
        ('manufacturing_process', 300), ('annual_volume', 160),
        ('order_quantities', 160), ('current_country', 160),
        ('preferred_countries', 300), ('excluded_countries', 300),
        ('certifications', 1000), ('quality_requirements', 1000),
        ('delivery_location', 300), ('target_pricing', 300),
        ('objectives', 1500), ('additional_requirements', 1500)
      ) as allowed(name, max_length) using (name)
      where allowed.name is null or jsonb_typeof(field.value) <> 'string'
        or char_length(field.value #>> '{}') > allowed.max_length
    ) end;
$$;
revoke all on function procurement_private.valid_intake(jsonb) from public, anon;
grant execute on function procurement_private.valid_intake(jsonb) to authenticated;

create table public.procurement_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  status text not null default 'draft' check (status = 'draft'),
  details jsonb not null default '{}'::jsonb check (procurement_private.valid_intake(details)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index procurement_requests_organization_updated_idx
  on public.procurement_requests(organization_id, updated_at desc);

create function procurement_private.touch_request()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function procurement_private.touch_request() from public, anon, authenticated;
create trigger touch_request before update on public.procurement_requests
for each row execute function procurement_private.touch_request();

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.procurement_requests enable row level security;

revoke all on public.organizations, public.organization_members, public.procurement_requests from public, anon, authenticated;
grant select on public.organizations, public.organization_members, public.procurement_requests to authenticated;
grant insert (owner_id, name) on public.organizations to authenticated;
grant insert (organization_id, created_by, details), update (details) on public.procurement_requests to authenticated;

create policy read_own_membership on public.organization_members
for select to authenticated using (
  user_id = (select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false)
);

create policy read_organization on public.organizations
for select to authenticated using (
  not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false)
  and (owner_id = (select auth.uid())
    or id in (select organization_id from public.organization_members where user_id = (select auth.uid())))
);

create policy create_owned_organization on public.organizations
for insert to authenticated with check (
  owner_id = (select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false)
);

create policy read_organization_requests on public.procurement_requests
for select to authenticated using (
  organization_id in (select organization_id from public.organization_members where user_id = (select auth.uid()))
);

create policy create_organization_draft on public.procurement_requests
for insert to authenticated with check (
  status = 'draft' and created_by = (select auth.uid())
  and organization_id in (select organization_id from public.organization_members where user_id = (select auth.uid()) and role = 'owner')
);

create policy edit_organization_draft on public.procurement_requests
for update to authenticated
using (
  status = 'draft'
  and organization_id in (select organization_id from public.organization_members where user_id = (select auth.uid()) and role = 'owner')
)
with check (
  status = 'draft'
  and organization_id in (select organization_id from public.organization_members where user_id = (select auth.uid()) and role = 'owner')
);
