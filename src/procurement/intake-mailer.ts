import "server-only";
import { Resend } from "resend";
import { portalServerDatabase } from "./portal-database";
import {
  deliverIntake,
  emailEnabled,
  retryCutoff,
  sandboxMailEnabled,
  sandboxNotice,
} from "./intake-email";
import { isUuid } from "./intake";

export async function notifyIntake(project: string) {
  const production = emailEnabled(process.env);
  if ((!production && !sandboxMailEnabled(process.env)) || !isUuid(project))
    return;
  const key = production
    ? process.env.RESEND_API_KEY
    : process.env.KK_SANDBOX_RESEND_KEY;
  const db = portalServerDatabase();
  if (!db || !key) {
    console.error("Intake mail unavailable");
    return;
  }
  const result = await deliverIntake(project, {
    async load() {
      // Bound automatic and manual retries within the provider deduplication period.
      const pending = await db
        .from("intake_email_queue")
        .select("project_id")
        .eq("project_id", project)
        .is("accepted_at", null)
        .gte("queued_at", new Date(retryCutoff()).toISOString())
        .maybeSingle();
      if (pending.error) throw Error();
      if (!pending.data) return null;
      const brief = await db
        .from("staff_intake_queue")
        .select("request_id,workspace,details")
        .eq("id", project)
        .is("approved_at", null)
        .maybeSingle();
      if (brief.error) throw Error();
      return brief.data;
    },
    async send(message, idempotencyKey) {
      const { data, error } = await new Resend(key).emails.send(
        production ? message : sandboxNotice(message),
        {
          idempotencyKey: production
            ? idempotencyKey
            : "sandbox/" + idempotencyKey,
        },
      );
      return !!data?.id && !error;
    },
    async mark() {
      const { data, error } = await db
        .from("intake_email_queue")
        .update({ accepted_at: new Date().toISOString() })
        .eq("project_id", project)
        .select("project_id")
        .single();
      return !!data && !error;
    },
  });
  if (result === "pending")
    console.error("Intake mail pending staff review", project);
}
