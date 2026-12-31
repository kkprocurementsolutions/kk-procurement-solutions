import { track } from "@/src/growth/server";
import { scheduleNotifications } from "@/src/procurement/notifications-server";
import { healthNotices } from "@/src/procurement/notifications";
import { healthDatabase } from "@/src/health/database";
import { intake } from "@/src/health/intake";

export async function POST(req: Request) {
  const fail = (status: number) => new Response(null, { status });
  if (
    req.headers.get("origin") !== new URL(req.url).origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail(403);
  if (Number(req.headers.get("content-length") ?? Infinity) > 4096)
    return fail(413);
  const row = intake(await req.json().catch(() => null));
  if (!row) return fail(400);
  try {
    const db = healthDatabase();
    if (!db) return fail(503);
    const { data, error } = await db
      .from("kk_health_requests")
      .insert(row)
      .select("id")
      .single();
    if (!error && data) track("Review request", data.id);
    if (!error && data) scheduleNotifications(healthNotices(data.id, row));
    if (error && error.code !== "23505") return fail(503);
    return new Response(null, { status: 202 });
  } catch {
    return fail(503);
  }
}
