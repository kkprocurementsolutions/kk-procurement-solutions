begin;
set local lock_timeout='3s';
alter table public.kk_sales_accounts add column campaign_review jsonb not null default '{}'::jsonb
constraint kk_review_draft_only check(jsonb_typeof(campaign_review)='object' and (campaign_review='{}'::jsonb or campaign_review @> '{"draftOnly":true}'::jsonb) and not (campaign_review ?| array['send','authorized','recipient','scheduled']));
grant update(campaign_review) on public.kk_sales_accounts to service_role;
do $$begin
if has_column_privilege('anon','public.kk_sales_accounts','campaign_review','select') or has_column_privilege('authenticated','public.kk_sales_accounts','campaign_review','update') or has_column_privilege('authenticated','public.kk_sales_accounts','campaign_review','select') or has_column_privilege('service_role','public.kk_sales_accounts','profile','update') or not (select relrowsecurity from pg_class where oid='public.kk_sales_accounts'::regclass) then raise exception 'Unexpected permissions'; end if;
end$$;
notify pgrst,'reload schema';
commit;
select count(*) as accounts,count(*) filter(where campaign_review='{}'::jsonb and profile @> '{"authorized":false}'::jsonb) as draft_only from public.kk_sales_accounts;
