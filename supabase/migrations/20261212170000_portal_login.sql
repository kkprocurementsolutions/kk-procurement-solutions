-- The account UUID remains the only identity used for authorization.
create table public.portal_usernames (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z][a-z0-9_]{2,29}$')
);
alter table public.portal_usernames enable row level security;
revoke all on public.portal_usernames from public, anon, authenticated, service_role;
grant select (username) on public.portal_usernames to authenticated;
create policy own_username on public.portal_usernames for select to authenticated
  using (user_id = (select auth.uid()));

-- The authenticated server action supplies the confirmed account ID. No reassignment.
grant insert (user_id,username) on public.portal_usernames to service_role;

-- Limit both identifiers against the same account. Never persist credentials.
create table procurement_private.password_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  started_at timestamptz not null,
  attempts integer not null
);
alter table procurement_private.password_attempts enable row level security;
revoke all on procurement_private.password_attempts from public,anon,authenticated,service_role;

create function public.portal_password_email(identifier text)
returns text language plpgsql security definer set search_path='' as $$
declare
  account_id uuid;
  address text;
  stamp timestamptz := clock_timestamp();
begin
  if identifier is null or char_length(identifier) not between 3 and 254 then return null; end if;
  if strpos(identifier,'@')>0 then
    select id,email into account_id,address from auth.users
      where lower(email)=lower(identifier) and email_confirmed_at is not null and deleted_at is null;
  else
    select u.id,u.email into account_id,address from public.portal_usernames n
      join auth.users u on u.id=n.user_id
      where n.username=lower(identifier) and u.email_confirmed_at is not null and u.deleted_at is null;
  end if;
  if account_id is null then return null; end if;
  insert into procurement_private.password_attempts as a values(account_id,stamp,1)
  on conflict(user_id) do update set
    attempts=case when a.started_at<=stamp-interval '5 minutes' then 1 else a.attempts+1 end,
    started_at=case when a.started_at<=stamp-interval '5 minutes' then stamp else a.started_at end
  where a.attempts<10 or a.started_at<=stamp-interval '5 minutes';
  if not found then return null; end if;
  return address;
end $$;
revoke all on function public.portal_password_email(text) from public,anon,authenticated;
grant execute on function public.portal_password_email(text) to service_role;
