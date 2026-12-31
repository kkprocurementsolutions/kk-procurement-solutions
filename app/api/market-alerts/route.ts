import { randomBytes } from "node:crypto";
import { growth, channel } from "@/src/growth/server";
import {
  pilot,
  pilotInbox,
  enabled,
  mail,
  hash,
  verify,
} from "@/src/growth/mail";
import { validTopics, site } from "@/src/growth/model";
import { indicators } from "@/src/markets/data";
const reply = (status: number) => new Response(null, { status });
export async function POST(req: Request) {
  const db = growth();
  if (!db) return reply(503);
  const url = new URL(req.url);
  const oneClick = url.searchParams.get("stop");
  if (Number(req.headers.get("content-length") ?? Infinity) > 2048)
    return reply(413);
  if (oneClick) {
    const fields = await req.formData().catch(() => null);
    if (fields?.get("List-Unsubscribe") !== "One-Click") return reply(400);
  } else if (
    req.headers.get("origin") !== url.origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return reply(403);
  const body = oneClick
    ? { token: oneClick }
    : await req.json().catch(() => null);
  if (!body) return reply(400);
  if (typeof body.token === "string") {
    const token = body.token;
    const confirming = !oneClick && /^[a-f0-9]{64}$/.test(token);
    const stop = confirming ? null : verify(token);
    if (!confirming && !stop) return reply(400);
    const { data, error } = await db.rpc("kk_market_choice", {
      digest: confirming ? hash(token) : null,
      stop_id: stop,
    });
    if (error) return reply(503);
    if (!data) return reply(410);
    return reply(204);
  }
  if (!enabled()) return reply(503);
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (
    pilot() &&
    (!process.env.CRON_SECRET ||
      req.headers.get("authorization") !==
        "Bearer " + process.env.CRON_SECRET ||
      email !== pilotInbox)
  )
    return reply(403);
  const topics = body.topics;
  if (
    !validTopics(topics) ||
    body.consent !== true ||
    email.length > 200 ||
    !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)
  )
    return reply(400);
  if (body.website) return reply(202);
  const token = randomBytes(32).toString("hex");
  const digest = hash(token);
  const { error } = await db
    .rpc("kk_market_request", {
      address: email,
      choice: topics,
      digest,
      source: await channel(),
    })
    .then(({ data, error }) => ({
      error: error ? "failed" : data ? null : "limited",
    }));
  if (error) return reply(error === "limited" ? 202 : 503);
  try {
    await mail(email, digest, {
      subject: "Confirm your KK market updates",
      text: [
        "Confirm your selections for monthly index updates and monthly moves of 5% or more.",
        indicators
          .filter((i) => topics.includes(i.slug))
          .map((i) => i.name)
          .join(", "),
        "Open the link and confirm within 24 hours. This replaces previous selections.",
        site + "/market-preferences#" + token,
        "If you did not request this, ignore this message. Your preferences will stay unchanged.",
      ].join("\n\n"),
    });
    return reply(202);
  } catch {
    await db.from("kk_market_pending").delete().eq("token_hash", digest);
    return reply(503);
  }
}
