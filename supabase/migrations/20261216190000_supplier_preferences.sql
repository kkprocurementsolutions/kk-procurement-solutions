create or replace function procurement_private.valid_intake(details jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(details) <> 'object' then false
    else case coalesce(nullif(details->>'supplier_search',''),'Open market search')
      when 'Open market search' then coalesce(details->>'supplier_list','')=''
      when 'New suppliers only' then btrim(coalesce(details->>'supplier_list',''))<>''
        and cardinality(string_to_array(details->>'supplier_list', E'\n')) <= 25
      when 'Benchmark my supplier' then btrim(coalesce(details->>'supplier_list',''))<>''
        and coalesce(details->>'supplier_list','') !~ E'[\r\n]'
      else false end and not exists (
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
        ('objectives', 1500), ('additional_requirements', 1500),
        ('supplier_search', 30), ('supplier_list', 4000)
      ) as allowed(name, max_length) using (name)
      where allowed.name is null or jsonb_typeof(field.value) <> 'string'
        or char_length(field.value #>> '{}') > allowed.max_length
    ) end;
$$;

create or replace view public.paid_order_research_inputs with (security_barrier = true) as
select o.id as order_id,
       o.approved_scope,
       r.details->>'product_name' as product_name,
       r.details->>'product_description' as product_description,
       r.details->>'annual_volume' as annual_volume,
       r.details->>'delivery_location' as delivery_location,
       r.details->>'supplier_search' as supplier_search,
       r.details->>'supplier_list' as supplier_list
from public.procurement_report_orders o
join public.procurement_projects p on p.id = o.project_id and p.organization_id = o.organization_id
join public.procurement_requests r on r.id = p.request_id and r.organization_id = p.organization_id
where o.paid_at is not null and r.status = 'submitted';

revoke all on public.paid_order_research_inputs from public, anon, authenticated, service_role;
grant select on public.paid_order_research_inputs to service_role;
