-- KK Procurement AI Sandbox only. Requires price-delivery-sandbox.sql.
begin;
create schema if not exists kk_price_mail;
revoke all on schema kk_price_mail from public,anon,authenticated,service_role;
create table kk_price_mail.outbox(
 request uuid not null references public.kk_price_test(id) on delete cascade,
 kind text not null check(kind in ('paid','ready','refund')),
 cents int not null check(cents between 0 and 14900),
 queued_at timestamptz not null default clock_timestamp(),
 attempts int not null default 0, accepted_at timestamptz, provider_id text,
 skipped boolean not null default false, primary key(request,kind,cents));
alter table kk_price_mail.outbox enable row level security;
revoke all on kk_price_mail.outbox from public,anon,authenticated,service_role;
create function kk_price_mail.enqueue() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.paid_at is null or new.approved_at is null or new.session_id is null or left(new.session_id,8)<>'cs_test_' then return new; end if;
 if old.paid_at is null then
 insert into kk_price_mail.outbox(request,kind,cents) values(new.id,'paid',0) on conflict do nothing;
 end if;
 if old.published_at is null and new.published_at is not null and new.report is not null and new.refunded<14900 then
 insert into kk_price_mail.outbox(request,kind,cents) values(new.id,'ready',0) on conflict do nothing;
 end if;
 if new.refunded>old.refunded then
 if new.refunded=14900 then update kk_price_mail.outbox set skipped=true where request=new.id and kind='ready' and accepted_at is null; end if;
 insert into kk_price_mail.outbox(request,kind,cents) values(new.id,'refund',new.refunded) on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function kk_price_mail.enqueue() from public,anon,authenticated,service_role;
create trigger kk_price_email after update of paid_at,published_at,refunded on public.kk_price_test for each row execute function kk_price_mail.enqueue();
commit;

create extension if not exists http with schema extensions;
create extension if not exists pg_cron;
select name,installed_version from pg_available_extensions where name in ('http','pg_cron');

begin;
create or replace function kk_price_mail.message(kind text, cents int, request uuid) returns jsonb language sql immutable set search_path='' as $$
with m as (select left(request::text,8) as ref,
case when kind='paid' then 'Payment confirmed' when kind='ready' then 'Your private report is ready' when cents=14900 then 'Full refund confirmed' else 'Partial refund confirmed' end as title,
case when kind='paid' then 'We received your $149 test payment. Our team will review the supplier increase and let you know when your report is ready.'
when kind='ready' then 'Sign in to your workspace, open the Supplier Price Increase Analyzer, and select Download private PDF. Your supplier information stays in the portal.'
when cents=14900 then 'We refunded the full $149 test payment. New downloads are now disabled. Previously downloaded files are unaffected.'
else 'Your test refunds now total $'||(cents/100.0)::numeric(8,2)::text||'. You still have access to your report once published.' end as body),
p as (select *, 'https://kk-procurement-solutions-qakhzi7vf.vercel.app/portal/price-increase' as portal from m)
select jsonb_build_object('from','KK Procurement Solutions <contact@kk-procurement-solutions.com>','to',jsonb_build_array('delivered@resend.dev'),
'subject','[Sandbox] '||title||' | Supplier Price Increase Analyzer '||ref,
 'text','KK Procurement Solutions | Supplier Price Increase Analyzer '||ref||E'\n\n'||body||E'\n\nSandbox only. No real money moved.'||case when kind='ready' then E'\n'||portal else '' end,
 'html','<div style="max-width:560px;margin:auto;font:16px/1.6 Arial;color:#163850"><div style="background:#102c40;padding:20px;color:white"><strong>KK Procurement Solutions</strong></div><div style="padding:20px"><small>SUPPLIER PRICE INCREASE ANALYZER &nbsp; / &nbsp; '||ref||'</small><h2>'||title||'</h2><p>'||body||'</p>'||case when kind='ready' then '<a style="display:inline-block;background:#086d64;color:white;padding:10px 18px" href="'||portal||'">Open private workspace</a>' else '' end||'<p style="color:#506075;font-size:13px">Sandbox only. No real money moved.</p></div></div>') from p;
$$;
create or replace function kk_price_mail.dispatch() returns text language plpgsql set search_path='' as $$
declare job kk_price_mail.outbox%rowtype; token text; res extensions.http_response; msg jsonb; provider text;
begin
 if not pg_try_advisory_xact_lock(14900962) then return 'busy'; end if;
 select * into job from kk_price_mail.outbox where not skipped and accepted_at is null and attempts<5 and queued_at>now()-interval '20 hours' order by queued_at limit 1 for update skip locked;
 if not found then return 'empty'; end if;
 select decrypted_secret into token from vault.decrypted_secrets where name='KK_PRICE_RESEND_SANDBOX_KEY';
 if token is null or left(token,3)<>'re_' then return 'unconfigured'; end if;
 msg:=kk_price_mail.message(job.kind,job.cents,job.request);
 update kk_price_mail.outbox set attempts=attempts+1 where request=job.request and kind=job.kind and cents=job.cents;
 begin
 select * into res from extensions.http(('POST','https://api.resend.com/emails',array[extensions.http_header('Authorization','Bearer '||token),extensions.http_header('Idempotency-Key','kk149/'||job.request::text||'/'||job.kind||'/'||job.cents::text)],'application/json',msg::text)::extensions.http_request);
 if res.status between 200 and 299 then provider:=nullif(res.content::jsonb->>'id',''); end if;
 exception when others then return 'retry'; end;
 if provider is null then return 'retry'; end if;
 update kk_price_mail.outbox set accepted_at=clock_timestamp(),provider_id=provider where request=job.request and kind=job.kind and cents=job.cents;
 return 'accepted';
end $$;
revoke all on all functions in schema kk_price_mail from public,anon,authenticated,service_role;
commit;

select cron.schedule('kk-price-mail-sandbox','* * * * *','select kk_price_mail.dispatch()');
