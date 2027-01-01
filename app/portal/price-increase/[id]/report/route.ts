import { owner } from "@/src/price/server";
import { isUuid } from "@/src/procurement/intake";
import { reconcile } from "@/src/price/delivery";
import { pdf } from "@/src/price/pdf";
export async function GET(
  _: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const headers = {
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
  };
  const deny = () =>
    new Response("Report unavailable.", { status: 404, headers });
  if (!isUuid(id)) return deny();
  const { db, user, orgs } = await owner();
  if (!orgs.length) return deny();
  const { data: r } = await db
    .from("kk_price_test")
    .select("brief,report,session_id,published_at")
    .eq("id", id)
    .eq("buyer", user.id)
    .in(
      "org",
      orgs.map((o) => o.id),
    )
    .not("paid_at", "is", null)
    .not("published_at", "is", null)
    .lt("refunded", 14900)
    .maybeSingle();
  if (!r?.report) return deny();
  try {
    if ((await reconcile(id, r.session_id)) >= 14900) return deny();
  } catch {
    return new Response("Payment verification pending. Retry later.", {status:503,headers});
  }
  try {
    return new Response(
      new Uint8Array(await pdf(r.brief, r.report, id, r.published_at)),
      {
        headers: {
          ...headers,
          "Content-Type": "application/pdf",
          "Content-Disposition":
            'attachment; filename="KK-price-review-' + id.slice(0, 8) + '.pdf"',
        },
      },
    );
  } catch {
    return new Response("Report rendering unavailable. Retry later.", {
      status: 503,
      headers,
    });
  }
}
