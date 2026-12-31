import Link from "next/link";
import { redirect } from "next/navigation";
import { access } from "../access";
import { assess, areas } from "@/src/health-score";

export const dynamic = "force-dynamic";
const path = "/portal/staff/sales/health-score";
const states = ["New", "Reviewed", "Closed"];
async function update(form: FormData) {
  "use server";
  const { user, db } = await access(true);
  const status = String(form.get("status"));
  if (!states.includes(status)) throw Error("Invalid status");
  const { data, error } = await db
    .from("kk_health_requests")
    .update({
      status,
      updated_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", String(form.get("id")))
    .eq("status", String(form.get("current")))
    .select("id")
    .maybeSingle();
  redirect(error || !data ? path + "?conflict=1" : path);
}
export default async function Inbox({
  searchParams,
}: {
  searchParams: Promise<{ conflict?: string; page?: string; request?: string }>;
}) {
  const { db } = await access();
  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page || "1") || 1);
  const query = db
    .from("kk_health_requests")
    .select("id,created_at,email,company,answers,score,status")
    .order("created_at", { ascending: false });
  if (params.request) query.eq("id", params.request);
  const { data, error } = await query.range(20 * (page - 1), 20 * page);
  return (
    <div className="space-y-5 text-slate-200">
      <Link className="text-teal-300" href="/portal/staff/sales">
        ← Sales CRM
      </Link>
      <h1 className="text-3xl font-bold">Procurement Health Score requests</h1>
      <p>
        Consent covers a reply about this review only. Verify identity and check
        existing accounts and do-not-contact restrictions before replying. A
        results email is requested automatically. No marketing follow-ups.
      </p>
      {params.request && (
        <Link href={path} className="text-teal-300">
          View all requests
        </Link>
      )}
      {params.conflict && (
        <p role="alert">
          Update failed or another reviewer changed this request. Check the
          current status.
        </p>
      )}
      {error ? (
        <p role="alert">Inbox unavailable.</p>
      ) : (
        !data.length && <p>No requests on this page.</p>
      )}
      {data?.slice(0, 20).map((r) => {
        const result = assess(r.answers);
        return (
          <article
            key={r.id}
            className="rounded-xl bg-slate-900 p-5 space-y-3 break-words"
          >
            <h2 className="text-xl text-teal-300">
              {r.company} · {r.score}/100 · {r.status}
            </h2>
            <p>
              {r.email} · {new Date(r.created_at).toUTCString()}
            </p>
            {result?.rows
              .filter((a) => a.score < 100)
              .slice(0, 2)
              .map((a) => (
                <p key={a.name}>
                  {a.name} ({a.score}%) · {a.action}{" "}
                  <Link className="underline" href={a.href}>
                    {a.offer}
                  </Link>
                </p>
              ))}
            <details>
              <summary>Review answers</summary>
              {areas.flatMap((a, i) =>
                a.questions.map(([q, ...choices], j) => (
                  <p key={q}>
                    {q} — {choices[r.answers[i * 2 + j]]}
                  </p>
                )),
              )}
            </details>
            <form action={update}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="current" value={r.status} />
              <select
                aria-label="Request status"
                className="bg-slate-800 p-2"
                name="status"
                defaultValue={r.status}
              >
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <button className="ml-4 text-teal-300">Save status</button>
            </form>
          </article>
        );
      })}
      {!params.request && page > 1 && (
        <Link href={path + "?page=" + (page - 1)}>Newer requests </Link>
      )}
      {data && data.length > 20 && (
        <Link href={path + "?page=" + (page + 1)}> Older requests</Link>
      )}
    </div>
  );
}
