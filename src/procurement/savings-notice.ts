import { reviewPath } from "./staff-review.ts";
import { staffEnvelope, retryCutoff } from "./intake-email.ts";

export async function deliverSavingsNotice(
  id: string,
  revision: number,
  io: {
    load: () => Promise<{ updated_at: string; feedback: string | null } | null>;
    send: (
      message: { from: string; to: string[]; subject: string; text: string },
      key: string,
    ) => Promise<boolean>;
  },
) {
  const path = reviewPath("savings." + id);
  if (!path || !Number.isSafeInteger(revision) || revision < 1)
    return "skipped";
  try {
    const row = await io.load();
    if (!row || !(Date.parse(row.updated_at) >= retryCutoff()))
      return "skipped";
    const notice = {
      ...staffEnvelope(),
      subject:
        (row.feedback ? "Updated" : "New") +
        " $299 Procurement Savings Assessment request | " +
        id.slice(0, 8),
      text: [
        "A Procurement Savings Assessment is ready for scope review.",
        "Submission does not confirm payment. Sign in with your KK staff account to review the purchase records.",
        "https://kk-procurement-solutions.com" + path,
        "Request " + id + " · Revision " + revision,
      ].join("\n\n"),
    };
    for (let i = 0; i < 2; i++) {
      if (
        await io
          .send(notice, "savings-intake/" + id + "/" + revision)
          .catch(() => false)
      )
        return "accepted";
    }
  } catch {
    /* Preserve the saved assessment without logging customer data. */
  }
  return "pending";
}
