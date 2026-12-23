-- Manual orders only. The service role reaches the private file via narrow RPCs.
alter table public.procurement_report_orders add column approved_pdf_sha256 text
  check (approved_pdf_sha256 ~ '^[a-f0-9]{64}$');
grant select(approved_pdf_sha256) on public.procurement_report_orders to authenticated, service_role;

create table procurement_private.manual_pdfs (
  order_id uuid primary key references public.procurement_report_orders(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  content bytea not null check (octet_length(content) between 100 and 2097152
    and substring(content from 1 for 5)='%PDF-'::bytea),
  digest text generated always as (encode(sha256(content),'hex')) stored,
  staged_by uuid not null,
  staged_at timestamptz not null default now(),
  approved_by uuid,
  approved_at timestamptz
);
alter table procurement_private.manual_pdfs enable row level security;
revoke all on procurement_private.manual_pdfs from public,anon,authenticated,service_role;

create function public.stage_manual_pdf(target uuid, actor uuid, payload text)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  perform 1 from public.procurement_report_orders where id=target and paid_at is not null
    and refund_status is null and coalesce(manual_refund_status,'partial')='partial'
    and fulfillment_status='in_progress' and research_workflow is null for update;
  if not found then return null; end if;
  insert into procurement_private.manual_pdfs as f(order_id,content,staged_by)
    values(target,decode(payload,'base64'),actor)
    on conflict(order_id) do update set revision=excluded.revision,content=excluded.content,
      staged_by=actor,staged_at=now() where f.approved_at is null
    returning revision into result;
  return result;
end $$;

create function public.preview_manual_pdf(target uuid, expected uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('pdf',encode(f.content,'base64'),'digest',f.digest)
  from procurement_private.manual_pdfs f join public.procurement_report_orders o on o.id=f.order_id
  where o.id=target and f.revision=expected and f.approved_at is null
    and o.fulfillment_status='in_progress' and o.paid_at is not null
    and o.refund_status is null and coalesce(o.manual_refund_status,'partial')='partial'
$$;

create function public.approve_manual_pdf(target uuid, expected uuid, expected_hash text, actor uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.procurement_report_orders where id=target and paid_at is not null
    and refund_status is null and coalesce(manual_refund_status,'partial')='partial'
    and fulfillment_status='in_progress' and research_workflow is null for update;
  if not found or actor is null then return false; end if;
  update procurement_private.manual_pdfs set approved_at=now(),approved_by=actor
    where order_id=target and revision=expected and digest=expected_hash and approved_at is null;
  if not found then return false; end if;
  update public.procurement_report_orders set approved_pdf_sha256=expected_hash,
    report_text='Your reviewed PDF is ready to download.',report_delivered_at=now(),
    research_draft=null,fulfillment_status='delivered' where id=target;
  return true;
end $$;

create function public.owner_manual_pdf(target uuid)
returns text language sql stable security definer set search_path='' as $$
  select encode(f.content,'base64') from procurement_private.manual_pdfs f
  join public.procurement_report_orders o on o.id=f.order_id
  join public.organizations org on org.id=o.organization_id
  where o.id=target and org.owner_id=auth.uid()
    and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
    and exists(select 1 from public.organization_members m where m.organization_id=org.id and m.user_id=auth.uid())
    and o.approved_pdf_sha256=f.digest and o.report_delivered_at=f.approved_at
    and o.fulfillment_status='delivered' and o.paid_at is not null
    and o.refund_status is null and coalesce(o.manual_refund_status,'partial')='partial'
$$;
revoke all on function public.stage_manual_pdf(uuid,uuid,text), public.preview_manual_pdf(uuid,uuid),
  public.approve_manual_pdf(uuid,uuid,text,uuid),public.owner_manual_pdf(uuid) from public,anon,authenticated,service_role;
grant execute on function public.stage_manual_pdf(uuid,uuid,text),public.preview_manual_pdf(uuid,uuid),
  public.approve_manual_pdf(uuid,uuid,text,uuid) to service_role;
grant execute on function public.owner_manual_pdf(uuid) to authenticated;


create function procurement_private.guard_manual_release() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if old.approved_pdf_sha256 is not null and
    (new.approved_pdf_sha256 is distinct from old.approved_pdf_sha256 or
     new.report_delivered_at is distinct from old.report_delivered_at or
     new.report_text is distinct from old.report_text or new.fulfillment_status <> 'delivered') then
    raise exception 'Released file is immutable';
  end if;
  if new.fulfillment_status='delivered' and
    exists(select from procurement_private.manual_pdfs f where f.order_id=new.id) and
    not exists(select from procurement_private.manual_pdfs f where f.order_id=new.id
      and f.approved_at=new.report_delivered_at and f.digest=new.approved_pdf_sha256) then
    raise exception 'Review the staged revision before release';
  end if;
  return new;
end $$;
revoke all on function procurement_private.guard_manual_release() from public,anon,authenticated,service_role;
create trigger guard_manual_release before update of approved_pdf_sha256,report_delivered_at,report_text,fulfillment_status
on public.procurement_report_orders for each row execute function procurement_private.guard_manual_release();
