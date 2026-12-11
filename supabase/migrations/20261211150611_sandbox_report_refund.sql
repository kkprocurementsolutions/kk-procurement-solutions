alter table public.procurement_report_orders
  add column refund_status text,
  add column refund_approved_at timestamptz,
  add column refund_approved_by uuid references auth.users(id),
  add column refund_review_note text,
  add column stripe_refund_id text unique,
  add constraint sandbox_report_refund_state check (
    (refund_status is null and refund_approved_at is null and refund_approved_by is null
      and refund_review_note is null and stripe_refund_id is null)
    or (
      refund_status is not null and refund_status in ('pending', 'review', 'succeeded')
      and fulfillment_status = 'in_progress' and paid_at is not null
      and coalesce(stripe_session_id ~ '^cs_test_[A-Za-z0-9_]+$', false)
      and coalesce(research_workflow #>> '{quality,status}' = 'no_leads', false)
      and coalesce(research_workflow -> 'research' = '[]'::jsonb, false)
      and refund_approved_at is not null and refund_approved_by is not null
      and refund_review_note is not null and char_length(btrim(refund_review_note)) between 1 and 1000
      and (refund_status <> 'succeeded' or stripe_refund_id is not null)
    )
  );

grant select (refund_status) on public.procurement_report_orders to authenticated;
grant select (refund_status, refund_approved_at, refund_approved_by, refund_review_note, stripe_refund_id),
  update (refund_status, refund_approved_at, refund_approved_by, refund_review_note, stripe_refund_id)
  on public.procurement_report_orders to service_role;
