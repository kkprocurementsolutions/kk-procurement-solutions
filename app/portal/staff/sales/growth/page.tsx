import { access } from "../access";
import { Report } from "@/src/growth/Report";
import { indicators } from "@/src/markets/data";
import Link from "next/link";
export const dynamic = "force-dynamic";
export default async function Growth({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { db } = await access();
  const page = Math.max(
    1,
    Number.parseInt((await searchParams).page || "1") || 1,
  );
  const [stats, members, active, delivery] = await Promise.all([
    db.rpc("kk_funnel"),
    db
      .from("kk_market_members")
      .select("email,topics,confirmed_at,stopped_at,channel")
      .order("confirmed_at", { ascending: false })
      .range((page - 1) * 25, page * 25),
    db
      .from("kk_market_members")
      .select("id", { count: "exact", head: true })
      .is("stopped_at", null),
    db
      .from("kk_market_delivery")
      .select("member", { count: "exact", head: true })
      .gte("sent_at", new Date(new Date().getTime() - 30 * 86400000).toISOString()),
  ]);
  if (stats.error || members.error || active.error || delivery.error)
    return <p>Conversion or subscriber data unavailable.</p>;
  return (
    <div className="space-y-6 text-slate-200">
      <Link href="/portal/staff/sales">← Sales CRM</Link>
      <h1 className="text-3xl font-bold">Conversions and market alerts</h1>
      <Report rows={stats.data} />
      <h2>
        {active.count} active subscribers · {delivery.count} indicator updates
        accepted in 30 days
      </h2>
      <p>
        Consent covers market updates only. Do not enroll subscribers in sales
        campaigns.
      </p>
      {members.data.slice(0, 25).map((m) => (
        <article
          key={m.email}
          className="rounded-xl bg-slate-900 p-4 break-words"
        >
          <b>
            {m.stopped_at ? "Unsubscribed" : "Confirmed"} · {m.email}
          </b>
          <p>
            {m.channel} · Confirmed {m.confirmed_at.slice(0, 10)} ·{" "}
            {indicators
              .filter((i) => m.topics.includes(i.slug))
              .map((i) => i.name)
              .join(", ")}
          </p>
        </article>
      ))}
      {page > 1 && <Link href={"?page=" + (page - 1)}>Previous </Link>}
      {members.data.length > 25 && (
        <Link href={"?page=" + (page + 1)}>Next</Link>
      )}
    </div>
  );
}
