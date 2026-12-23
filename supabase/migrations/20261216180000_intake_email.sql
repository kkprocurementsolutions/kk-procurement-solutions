-- Only the first successful submission creates a project. Store no duplicate brief.
create table public.intake_email_queue (
  project_id uuid primary key references public.procurement_projects(id) on delete cascade,
  queued_at timestamptz not null default now(),
  accepted_at timestamptz
);
alter table public.intake_email_queue enable row level security;
revoke all on public.intake_email_queue from public, anon, authenticated, service_role;
grant select, update(accepted_at) on public.intake_email_queue to service_role;

create function procurement_private.queue_intake_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.intake_email_queue(project_id) values (new.id);
  return new;
end;
$$;
revoke all on function procurement_private.queue_intake_email() from public, anon, authenticated;
create trigger queue_intake_email after insert on public.procurement_projects
for each row execute function procurement_private.queue_intake_email();
