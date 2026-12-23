import "server-only";
import { Resend } from "resend";
import { emailEnabled } from "./intake-email";
import { savingsIntakeTable } from "./portal-config";
import { portalServerDatabase } from "./portal-database";
import { deliverSavingsNotice } from "./savings-notice";

export async function notifySavings(id: string, revision: number) {
  if (
    !emailEnabled(process.env) ||
    savingsIntakeTable() !== "savings_live_assessments"
  )
    return "disabled";
  const key = process.env.RESEND_API_KEY;
  const db = portalServerDatabase();
  if (!key || !db) {
    console.error("Savings intake mail unavailable");
    return "pending";
  }
  const result = await deliverSavingsNotice(id, revision, {
    async load() {
      const { data, error } = await db
        .from("savings_live_assessments")
        .select("updated_at,feedback")
        .eq("id", id)
        .eq("status", "submitted")
        .eq("revision", revision)
        .maybeSingle();
      if (error) throw Error("Unavailable");
      return data;
    },
    async send(message, idempotencyKey) {
      const { data, error } = await new Resend(key).emails.send(message, {
        idempotencyKey,
      });
      return !!data?.id && !error;
    },
  });
  if (result === "pending")
    console.error("Savings intake mail pending staff review", id, revision);
  return result;
}
