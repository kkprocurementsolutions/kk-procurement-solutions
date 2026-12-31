import "server-only";
import { after } from "next/server";
import { Resend } from "resend";
import { deliverNotices } from "./notifications";

export function scheduleNotifications(
  notices: Parameters<typeof deliverNotices>[0],
) {
  if (
    process.env.VERCEL_ENV !== "production" ||
    process.env.VERCEL_PROJECT_ID !== "prj_gHOMgz1YbaYflrSngYV2ScKMpLwl" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !==
      "https://wugnlrrdohzuvcacrmhf.supabase.co"
  )
    return;
  after(async () => {
    const key = process.env.RESEND_API_KEY;
    if (!key) {
      console.error("Notification service unavailable");
      return;
    }
    const client = new Resend(key);
    await deliverNotices(notices, async (message, idempotencyKey) => {
      const { data, error } = await client.emails.send(message, {
        idempotencyKey,
      });
      return Boolean(data?.id && !error);
    });
  });
}
