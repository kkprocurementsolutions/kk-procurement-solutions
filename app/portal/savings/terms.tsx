export function AssessmentTerms({ sample = true }: { sample?: boolean }) {
  return (
    <aside className="my-6 max-w-3xl rounded-xl border border-current p-5 leading-7">
      <h2 className="font-bold">Assessment terms{sample && " · Sandbox"}</h2>
      <p className="mt-2">
        The one-time $299 fee covers a staff-reviewed PDF for the purchases in
        your approved scope, including a 90-day action plan. Allow 5–10 business
        days after scope approval and payment. We’ll confirm the scope before
        asking you to pay.
      </p>
      <p className="mt-2">
        If we can’t deliver the agreed assessment, we’ll issue a full refund. A
        completed assessment may find no credible savings. That result alone
        doesn’t qualify for a refund. Savings aren’t guaranteed. Implementation
        requires a separate agreement.
      </p>
    </aside>
  );
}
