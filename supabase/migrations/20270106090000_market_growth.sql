begin;
create table public.kk_conversions (
 event text not null, ref uuid not null, channel text not null,
 recorded_at timestamptz not null default now(), primary key(event,ref)
);
create index on public.kk_conversions(recorded_at);
create table public.kk_market_pending(
 token_hash text primary key, email text unique not null, topics text[] not null,
 channel text not null, requested_at timestamptz not null default now()
);
create table public.kk_market_members(
 id uuid primary key default gen_random_uuid(), email text unique not null,
 topics text[] not null, channel text not null, confirmed_at timestamptz not null default now(),
 stopped_at timestamptz, consent_version text not null default 'market-v1'
);
create table public.kk_market_delivery(
 member uuid references public.kk_market_members on delete cascade,
 issue text not null, sent_at timestamptz default now(), primary key(member,issue)
);
alter table public.kk_market_members enable row level security;
alter table public.kk_market_pending enable row level security;
alter table public.kk_market_delivery enable row level security;
alter table public.kk_conversions enable row level security;
revoke all on public.kk_market_members,public.kk_market_pending,public.kk_market_delivery,public.kk_conversions from public,anon,authenticated;
grant select,insert,update,delete on public.kk_market_members,public.kk_market_pending,public.kk_market_delivery,public.kk_conversions to service_role;

create function public.kk_market_choice(digest text, stop_id uuid) returns uuid language plpgsql set search_path='' as $$
declare p public.kk_market_pending; m uuid; address text;
begin
 if stop_id is not null then
  select email into address from public.kk_market_members where id=stop_id;
  delete from public.kk_market_pending where email=address;
  update public.kk_market_members set stopped_at=now() where id=stop_id and stopped_at is null;
  return stop_id;
 end if;
 delete from public.kk_market_pending where token_hash=digest and requested_at>now()-interval '24 hours' returning * into p;
 if not found then return null; end if;
 insert into public.kk_market_members(email,topics,channel) values(p.email,p.topics,p.channel)
 on conflict(email) do update set topics=excluded.topics,confirmed_at=now(),stopped_at=null returning id into m;
 insert into public.kk_conversions(event,ref,channel) values ('Subscription confirmed',m,p.channel) on conflict do nothing;
 return m;
end $$;
create function public.kk_funnel() returns table(source text, action text, total bigint)
language sql stable set search_path='' as $$
 select channel,event,count(*) from public.kk_conversions where recorded_at>=now()-interval '30 days' group by channel,event
$$;
revoke execute on function public.kk_market_choice(text,uuid),public.kk_funnel() from public,anon,authenticated;
grant execute on function public.kk_market_choice(text,uuid),public.kk_funnel() to service_role;
create function public.kk_market_request(address text,choice text[],digest text,source text)
returns boolean language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(410812);
 if (select count(*) from public.kk_market_pending where requested_at>now()-interval '1 hour')>=100 then return false; end if;
 insert into public.kk_market_pending(email,topics,token_hash,channel) values(address,choice,digest,source)
 on conflict(email) do update set topics=choice,token_hash=digest,channel=source,requested_at=now()
 where public.kk_market_pending.requested_at < now()-interval '15 minutes';
 return found;
end $$;
revoke execute on function public.kk_market_request(text,text[],text,text) from public,anon,authenticated;
grant execute on function public.kk_market_request(text,text[],text,text) to service_role;
commit;
