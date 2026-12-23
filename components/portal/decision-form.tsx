"use client";
import { reportDeliveryEstimate } from "@/src/procurement/report-delivery";
import { useActionState } from "react";
import { recordDecision } from "@/app/portal/intake-actions";
import { reportPriceLabel } from "@/src/procurement/report-pricing";

export function DecisionForm({
  project,
  revision,
  decision,
}: {
  project: string;
  revision: number;
  decision: "question" | "reply" | "approve";
}) {
  const [error, submit, pending] = useActionState(
    recordDecision.bind(null, project, revision, decision),
    "",
  );
  const approval = decision === "approve";
  const [label, action] = approval
    ? ["Agreed scope shown to the customer", "Approve scope"]
    : decision === "question"
      ? ["What does the customer need to clarify?", "Post question"]
      : ["Your answer", "Send reply"];
  return (
    <form action={submit} className="mt-4 space-y-3 text-sm">
      <label className="block font-medium">
        {label}
        <textarea
          required
          name="content"
          minLength={approval ? 10 : 1}
          maxLength={3000}
          rows={approval ? 5 : 3}
          className="mt-2 block w-full rounded-lg border border-slate-600 bg-slate-950 p-3 text-white"
        />
      </label>
      {approval && (
        <label className="block text-slate-200">
          <input name="confirm" type="checkbox" required /> I verified the
          requirements and agreed scope. Create one unpaid {reportPriceLabel}{" "}
          order. Estimated delivery is {reportDeliveryEstimate}. Approval also starts the separate seven-day checkout window.
        </label>
      )}
      <p className="text-xs text-slate-400">
        {decision === "reply"
          ? "Your answer will be visible to KK staff."
          : "Visible in the customer portal. No email or charge is sent."}
      </p>
      {error && (
        <p role="alert" className="text-amber-200">
          {error}
        </p>
      )}
      <button
        disabled={pending}
        className="rounded-lg bg-sky-300 px-4 py-2 font-semibold text-slate-950 hover:bg-sky-200 disabled:opacity-50"
      >
        {pending ? "Saving…" : action}
      </button>
    </form>
  );
}
