import { growth } from "@/src/growth/server";
import { pilot, pilotInbox, enabled, sign, mail } from "@/src/growth/mail";
import { issues, digest, site } from "@/src/growth/model";
import { readings } from "@/src/markets/server";
export const maxDuration = 60;
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret)
    return new Response(null, { status: 401 });
  const db = growth();
  if (!db || !enabled()) return new Response(null, { status: 503 });
  const cleanup = new Date(),
    start = Date.now();
  await db
    .from("kk_market_pending")
    .delete()
    .lt("requested_at", new Date(+cleanup - 86400000).toISOString());
  const series = await readings();
  const now = new Date();
  let sent = 0,
    failed = 0,
    scanned = 0;
  for (let offset = 0; ; offset += 50) {
    const { data, error } = await db
      .from("kk_market_members")
      .select("id,email,topics,confirmed_at")
      .is("stopped_at", null)
      .order("id")
      .range(offset, offset + 49);
    if (error) throw Error("Cannot load subscribers");
    for (const member of data) {
      if (Date.now() - start > 50000)
        return Response.json(
          { sent, failed, scanned, remaining: true },
          { status: 503 },
        );
      if (pilot() && member.email !== pilotInbox) continue;
      scanned++;
      const eligible = issues(series, member.topics, now);
      if (!eligible.length) continue;
      const previous = await db
        .from("kk_market_delivery")
        .select("issue")
        .eq("member", member.id)
        .in(
          "issue",
          eligible.map((p) => p.key),
        );
      if (previous.error) {
        failed++;
        continue;
      }
      const fresh = eligible.filter(
        (p) => !previous.data.some((r) => r.issue === p.key),
      );
      if (!fresh.length) continue;
      const active = await db
        .from("kk_market_members")
        .select("id")
        .eq("id", member.id)
        .eq("confirmed_at", member.confirmed_at)
        .is("stopped_at", null)
        .maybeSingle();
      if (active.error) {
        failed++;
        continue;
      }
      if (!active.data) continue;
      const stop = member.id + "." + sign(member.id);
      try {
        await mail(
          member.email,
          member.id + ":" + fresh.map((p) => p.key).join(","),
          digest(
            fresh,
            site + "/market-preferences#" + stop,
            pilot()
              ? "Internal preview only · Not for distribution"
              : process.env.KK_MAILING_ADDRESS!,
          ),
          stop,
        );
        const saved = await db.from("kk_market_delivery").upsert(
          fresh.map((p) => ({ member: member.id, issue: p.key })),
          { onConflict: "member,issue", ignoreDuplicates: true },
        );
        if (saved.error) throw Error("Cannot save");
        sent++;
      } catch {
        failed++;
      }
      await new Promise((resolve) => setTimeout(resolve, 550));
    }
    if (data.length < 50) break;
  }
  return Response.json(
    { sent, failed, scanned },
    { status: failed ? 503 : 200 },
  );
}
