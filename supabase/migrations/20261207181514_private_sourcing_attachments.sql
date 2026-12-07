insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sourcing-attachments', 'sourcing-attachments', false, 4194304, array['application/pdf']);

create function procurement_private.can_access_sourcing_attachment(
  object_name text, editing boolean
)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.procurement_requests as request
    join public.organization_members as member on member.organization_id = request.organization_id
    where member.user_id = (select auth.uid())
      and request.organization_id::text = split_part(object_name, '/', 1)
      and request.id::text = split_part(object_name, '/', 2)
      and object_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}__[A-Za-z0-9_-]{1,80}[.]pdf$'
      and (not editing or (request.status = 'draft' and member.role = 'owner'))
  );
$$;
revoke all on function procurement_private.can_access_sourcing_attachment(text, boolean) from public, anon;
grant execute on function procurement_private.can_access_sourcing_attachment(text, boolean) to authenticated;

create policy read_sourcing_attachments on storage.objects
for select to authenticated using (
  bucket_id = 'sourcing-attachments' and procurement_private.can_access_sourcing_attachment(name, false)
);

create policy add_sourcing_draft_attachment on storage.objects
for insert to authenticated with check (
  bucket_id = 'sourcing-attachments' and procurement_private.can_access_sourcing_attachment(name, true)
);

create policy remove_sourcing_draft_attachment on storage.objects
for delete to authenticated using (
  bucket_id = 'sourcing-attachments' and procurement_private.can_access_sourcing_attachment(name, true)
);
