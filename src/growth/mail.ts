import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { Resend } from "resend";
import { site } from "./model";
export const pilotInbox = "contact@kk-procurement-solutions.com";
export const pilot = () => process.env.KK_MARKET_MAIL === "pilot";
export function enabled() {
  return (
    (pilot() ||
      (process.env.KK_MARKET_MAIL === "true" &&
        !!process.env.KK_MAILING_ADDRESS?.trim())) &&
    !!process.env.RESEND_API_KEY &&
    (process.env.KK_MARKET_SECRET?.length ?? 0) >= 32
  );
}
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const sign = (id: string) =>
  createHmac("sha256", process.env.KK_MARKET_SECRET!)
    .update("stop/" + id)
    .digest("hex");
export function verify(token: string) {
  const [id, sig] = token.split(".");
  return /^[0-9a-f-]{36}\.[0-9a-f]{64}$/.test(token) &&
    timingSafeEqual(Buffer.from(sign(id)), Buffer.from(sig))
    ? id
    : null;
}
export async function mail(
  to: string,
  key: string,
  message: { text: string; subject: string },
  stop?: string,
) {
  if (!enabled() || (pilot() && to !== pilotInbox)) throw Error("Disabled");
  const { data, error } = await new Resend(
    process.env.RESEND_API_KEY,
  ).emails.send(
    {
      from: "KK Procurement Solutions <inquiries@kk-procurement-solutions.com>",
      replyTo: "contact@kk-procurement-solutions.com",
      to: [to],
      ...message,
      subject: (pilot() ? "[Internal pilot] " : "") + message.subject,
      ...(stop
        ? {
            headers: {
              "List-Unsubscribe":
                "<" + site + "/api/market-alerts?stop=" + stop + ">",
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
          }
        : {}),
    },
    { idempotencyKey: hash(key) },
  );
  if (error || !data?.id) throw Error("Mail failed");
}
