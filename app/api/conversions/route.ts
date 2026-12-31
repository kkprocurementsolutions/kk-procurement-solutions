import { clicks } from "@/src/growth/model";
import { record, growth } from "@/src/growth/server";
export async function POST(req: Request) {
  if (
    !growth() ||
    req.headers.get("origin") !== new URL(req.url).origin ||
    Number(req.headers.get("content-length") ?? Infinity) > 256
  )
    return new Response(null, { status: 403 });
  const value = await req.text();
  if (!clicks.includes(value)) return new Response(null, { status: 400 });
  await record(value, crypto.randomUUID());
  return new Response(null, { status: 204 });
}
