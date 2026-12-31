import { assess } from "../health-score.ts";
import { staffEnvelope } from "./intake-email.ts";

const site = "https://kk-procurement-solutions.com";
type Notice = ReturnType<typeof staffEnvelope> & {
  subject: string;
  text: string;
  replyTo?: string;
};
type Send = (message: Notice, key: string) => Promise<boolean>;

export function healthNotices(
  id: string,
  row: {
    company: string;
    email: string;
    answers: unknown;
    consent_version: string;
  },
) {
  const result = assess(row.answers);
  if (!result || row.consent_version !== "review-v1") return [];
  const priorities = result.rows.filter((r) => r.score < 100).slice(0, 2);
  const summary = (staff: boolean) =>
    [
      "Procurement Health Score — " + result.score + "/100",
      ...result.rows.map((r) => r.name + " · " + r.score + "%"),
      "",
      "Suggested next steps",
      ...(priorities.length
        ? priorities.map((r) =>
            staff
              ? r.action + "\n" + r.offer + " — " + site + r.href
              : r.action,
          )
        : [
            staff
              ? "Review one purchase each quarter and monitor market trends at " +
                site +
                "/market-intelligence"
              : "Review one purchase each quarter and check for changes in supplier performance.",
          ]),
    ].join("\n");
  const envelope = staffEnvelope();
  const company =
    row.company.replace(/[^\p{L}\p{N} &'-]/gu, " ").trim() || "Company";
  return [
    {
      key: "health-staff/" + id,
      message: {
        ...envelope,
        subject:
          "New Procurement Health Score lead — " +
          company +
          " — " +
          result.score +
          "/100",
        text: [
          "Review requested. Check existing accounts and contact restrictions before replying.",
          site + "/portal/staff/sales/health-score?request=" + id,
          "Company (self-reported) · " + company,
          "Email · " + row.email,
          summary(true),
        ].join("\n\n"),
      },
    },
    {
      key: "health-results/" + id,
      message: {
        from: envelope.from,
        to: [row.email],
        replyTo: envelope.to[0],
        subject: "Your Procurement Health Score results",
        text: [
          "Thank you for requesting a review. Our team received your answers.",
          summary(false),
          "This self-assessment reflects the answers provided. It does not predict savings or rank your company against peers.",
          "If you did not request this review, you can disregard this email.",
        ].join("\n\n"),
      },
    },
  ];
}
export function paidNotice(kind: "sourcing" | "savings", id: string) {
  const sourcing = kind === "sourcing";
  const label = sourcing
    ? "$199 Sourcing Report"
    : "$299 Procurement Savings Assessment";
  return {
    key: "payment-" + kind + "/" + id,
    message: {
      ...staffEnvelope(),
      subject: "Payment received — " + label + " — " + id.slice(0, 8),
      text: [
        "Payment confirmed for the " + label + ".",
        "Reference · " + id,
        "Check the current order and refund status before starting fulfillment.",
        site +
          "/portal/staff" +
          (sourcing ? "#order-" + id : "/savings#approved"),
      ].join("\n\n"),
    },
  };
}

export async function deliverNotices(
  notices: { key: string; message: Notice }[],
  send: Send,
  wait = async () => new Promise<void>((resolve) => setTimeout(resolve, 1200)),
) {
  for (const { key, message } of notices) {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await wait();
      try {
        if (await send(message, key)) break;
      } catch {
        /* provider details may contain personal data */
      }
      if (attempt === 2) console.error("Notification failed", key);
    }
  }
}
