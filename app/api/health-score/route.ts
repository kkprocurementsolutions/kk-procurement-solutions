import { portalServerDatabase } from "@/src/procurement/portal-database";
import { portalConfig } from "@/src/procurement/portal-config";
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
  if (
    process.env.VERCEL_ENV !== "production" ||
    process.env.VERCEL_PROJECT_ID !== "prj_gHOMgz1YbaYflrSngYV2ScKMpLwl" ||
    portalConfig()?.url.replace(/\/$/, "") !==
      "https://wugnlrrdohzuvcacrmhf.supabase.co"
  )
    return fail(503);
  try {
    const db = portalServerDatabase();
    if (!db) return fail(503);
    const { error } = await db.from("kk_health_requests").insert(row);
    if (error && error.code !== "23505") return fail(503);
    return new Response(null, { status: 202 });
  } catch {
    return fail(503);
  }
}
