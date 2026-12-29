import Link from "next/link";
import { redirect } from "next/navigation";
import { access } from "./access";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Sales CRM",
  robots: { index: false, follow: false },
};
const path = "/portal/staff/sales";
const stages = [
  "Research",
  "Review",
  "Qualified",
  "Deferred",
  "Do not contact",
];
const field =
  "block mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 p-2 text-white";
async function save(data: FormData) {
  "use server";
  const { user, db } = await access(true);
  const val = (key: string) => String(data.get(key) ?? "").trim();
  const id = val("id"),
    revision = Number(val("revision")),
    stage = val("stage"),
    owner = val("owner"),
    task = val("task"),
    notes = val("notes"),
    due = val("due") || null;
  if (
    !/^[SL]\d+$/.test(id) ||
    !val("revision") ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    !stages.includes(stage) ||
    owner.length > 80 ||
    task.length > 180 ||
    notes.length > 2000 ||
    (due && !/^\d{4}-\d\d-\d\d$/.test(due)) ||
    (stage === "Do not contact" && val("lock") !== "on")
  )
    redirect(path + "?message=invalid");
  const { data: row, error } = await db
    .from("kk_sales_accounts")
    .update({
      stage,
      owner,
      task,
      notes,
      due,
      revision: revision + 1,
      updated_by: user.id,
    })
    .eq("id", id)
    .eq("revision", revision)
    .select("id")
    .maybeSingle();
  if (error || !row) redirect(path + "?message=conflict");
  redirect(path + "?message=saved&active=" + id + "#" + id);
}
export default async function Sales({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { db } = await access();
  const params = await searchParams;
  const { data, error } = await db
    .from("kk_sales_accounts")
    .select("id,profile,stage,owner,due,task,notes,revision");
  if (error || !data)
    return (
      <p>
        Sales data unavailable. Refresh or return to{" "}
        <Link href="/portal/staff">staff fulfillment</Link>.
      </p>
    );
  const today = new Date().toISOString().slice(0, 10);
  const choices = [
    "All accounts",
    "Purchasing evidence",
    "Manual review",
    "Due now",
    ...stages,
  ];
  const view = String(params.view || choices[0]);
  const rows = data
    .filter((r) =>
      view === choices[1]
        ? r.profile.status.toLowerCase().includes("purchasing")
        : view === choices[2]
          ? r.profile.status === view
          : view === choices[3]
            ? r.stage !== stages[4] && r.due && r.due <= today
            : stages.includes(view)
              ? r.stage === view
              : true,
    )
    .sort((a, b) => a.profile.rank - b.profile.rank);
  return (
    <div className="space-y-5 text-slate-200">
      <Link className="text-sky-300" href="/portal/staff">
        ← Staff fulfillment
      </Link>
      <Link
        href="/portal/staff/sales/campaigns"
        className="inline-block ml-5 text-teal-300 font-semibold"
      >
        Review campaigns →
      </Link>
      <Link
        href="/portal/staff/sales/new"
        className="ml-5 text-teal-300 font-semibold"
      >
        Add prospect + opening email
      </Link>
      <div className="rounded-2xl border border-slate-700 bg-slate-900 p-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">
          Agent 25 · Contact intelligence
        </p>
        <h1 className="my-3 text-3xl font-semibold text-white">Sales CRM</h1>
        <p>
          {data.length} accounts · {data.filter((r) => r.owner).length} assigned
          · <strong className="text-amber-200">Outreach disabled</strong>
        </p>
        <p className="mt-2 text-sm">
          Published roles and company addresses are separate findings. Mail
          routing does not confirm a mailbox or buying authority. All work stays
          internal.
        </p>
      </div>
      {params.message && (
        <p role="status">
          {params.message === "saved"
            ? "Review saved."
            : params.message === "invalid"
              ? "Check your entries. Permanent suppression needs confirmation."
              : "Save failed. Reload to check for a newer review or a permanent hold."}
        </p>
      )}
      <form className="flex items-end gap-3">
        <label>
          Show accounts
          <select name="view" defaultValue={view} className={field}>
            {choices.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <button className="rounded-lg bg-sky-200 px-4 py-2 font-bold text-slate-950">
          Filter
        </button>
      </form>
      {!rows.length && <p>No matching accounts.</p>}
      {rows.map((r) => {
        const p = r.profile;
        return (
          <details
            id={r.id}
            key={r.id + r.revision}
            open={params.active === r.id}
            className="scroll-mt-24 rounded-xl border border-slate-700 bg-slate-900 p-4"
          >
            <summary className="cursor-pointer">
              <strong className="text-white">
                {p.rank}. {p.company}
              </strong>{" "}
              · <span className="text-teal-200">{p.status}</span>
              <span className="mt-1 block text-sm text-slate-300">
                {r.stage} · {r.owner || "Unassigned"} · {r.task || "No task"}{" "}
                {r.due && " · " + r.due}
              </span>
            </summary>
            <div className="my-4 grid gap-4 border-y border-slate-700 py-4 text-sm md:grid-cols-2">
              <div>
                <Link
                  prefetch={false}
                  className="inline-block mb-2 font-semibold text-teal-300"
                  href={"/portal/staff/sales/campaigns?account=" + r.id}
                >
                  Review campaign →
                </Link>
                <p>Target role · {p.buyer}</p>
                <p>
                  {p.person
                    ? p.person + " · " + p.role
                    : "No published name confirmed"}
                </p>
                {p.bio && (
                  <a
                    className="text-sky-300 underline"
                    href={p.bio}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Role source
                  </a>
                )}
              </div>
              <div className="break-words">
                <p>
                  {p.email || "No email identified"} · {p.channel}
                </p>
                <p>
                  {p.mx} · Checked {p.observed}
                </p>
                <a
                  className="text-sky-300 underline"
                  href={p.source}
                  target="_blank"
                  rel="noreferrer"
                >
                  Company source
                </a>
                <p className="text-amber-200">{p.risk}</p>
              </div>
            </div>
            <form action={save} className="grid gap-3 text-sm md:grid-cols-2">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="revision" value={r.revision} />
              <label>
                Account owner
                <input
                  className={field}
                  name="owner"
                  defaultValue={r.owner}
                  maxLength={80}
                />
              </label>
              <label>
                Stage
                <select name="stage" className={field} defaultValue={r.stage}>
                  {stages
                    .filter((s) => r.stage !== stages[4] || s === r.stage)
                    .map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                </select>
              </label>
              <label>
                Next internal task
                <input
                  className={field}
                  name="task"
                  defaultValue={r.task}
                  maxLength={180}
                />
              </label>
              <label>
                Review date
                <input
                  type="date"
                  name="due"
                  className={field}
                  defaultValue={r.due || ""}
                />
              </label>
              <label className="md:col-span-2">
                Research notes
                <textarea
                  name="notes"
                  className={field}
                  maxLength={2000}
                  defaultValue={r.notes}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  name="lock"
                  defaultChecked={r.stage === stages[4]}
                />{" "}
                Confirm permanent hold if selecting Do not contact
              </label>
              <button className="rounded-lg bg-teal-200 px-4 py-2 font-semibold text-slate-950">
                Save internal review
              </button>
            </form>
          </details>
        );
      })}
    </div>
  );
}
