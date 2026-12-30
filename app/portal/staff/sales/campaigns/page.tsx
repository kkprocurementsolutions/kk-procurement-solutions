import Link from "next/link";
import { access } from "../access";
import { campaign, path, stops, type Account } from "./review";
import { record } from "./actions";
import Editor from "./editor";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Campaign review",
  robots: { index: false, follow: false },
};
const views = [
  "All",
  "Pending",
  "Needs edits",
  "Approved",
  "Manual review",
  "Stopped",
  "Buyer listed",
  "Verify title",
  "Find buyer",
  "Unassigned",
];
const panel = "rounded-2xl border border-slate-700 bg-slate-900 p-5";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { db, user } = await access();
  const q = await searchParams;
  const { data, error } = await db
    .from("kk_sales_accounts")
    .select("id,profile,revision,owner,stage,campaign_review");
  if (error || !data)
    return (
      <p>
        Campaigns unavailable.{" "}
        <Link href="/portal/staff/sales">Return to Sales CRM</Link>
      </p>
    );
  const rows = (data as Account[])
    .flatMap((a) => {
      const c = campaign(a);
      return c ? [{ a, c }] : [];
    })
    .sort(
      (x, y) =>
        Number(!!x.c.stop) - Number(!!y.c.stop) ||
        x.c.company.localeCompare(y.c.company),
    );
  const view = views.find((x) => x === q.view) || "All";
  const filtered = rows.filter(
    ({ a, c }) =>
      view === "All" ||
      view === c.route ||
      (view === "Unassigned" && !a.owner) ||
      (view === "Stopped" && c.stop) ||
      (view === "Pending" && c.messages.some((m) => m.state === "Pending")) ||
      (view === "Approved" && c.approved === c.messages.length) ||
      (view === "Needs edits" && c.edits),
  );
  const selected = filtered.find((x) => x.a.id === q.account) || filtered[0],
    step = /^[0-4]$/.test(String(q.step)) ? Number(q.step) : 0;
  const link = (id: string, i = 0) =>
    path +
    "?account=" +
    id +
    "&step=" +
    i +
    "&view=" +
    encodeURIComponent(view) +
    "#draft";
  const total = rows.reduce((n, r) => n + r.c.approved, 0);
  return (
    <div className="space-y-5 text-slate-100">
      <Link href="/portal/staff/sales" className="text-sky-300">
        ← Sales CRM
      </Link>
      <header className={panel}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="text-xs tracking-widest text-teal-200">
            AGENT 26 · INTERNAL REVIEW
          </span>
          <strong className="text-sm text-amber-200">Sending disabled</strong>
        </div>
        <h1 className="my-2 text-3xl font-bold">Campaign review</h1>
        <p>
          {rows.length} accounts · {total} of{" "}
          {rows.reduce((sum, row) => sum + row.c.messages.length, 0)} drafts
          approved · {rows.filter((x) => x.c.stop).length} stopped
        </p>
        <p className="mt-2 text-sm text-slate-300">
          Email and LinkedIn are alternative paths. Timing is illustrative.
          Nothing is scheduled. Save edits before switching drafts.
        </p>
        <p className="mt-2 text-sm text-teal-200">
          Start with the sourcing challenge. Discuss the $199 report only after
          the prospect expresses interest in finding suppliers. A LinkedIn
          connection alone is not a buying signal.
        </p>
      </header>
      {q.notice && (
        <p role="status" className="rounded-lg bg-slate-800 p-3">
          {q.notice === "saved"
            ? "Saved for staff review. Nothing was sent."
            : q.notice === "conflict"
              ? "Not saved. Check the latest shared version before trying again."
              : "Not saved. Check the hold status and fields. Save wording changes before approval."}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <aside className="min-w-0">
          <form className="mb-3 flex gap-2">
            <select
              aria-label="Campaign filter"
              name="view"
              defaultValue={view}
              className="grow rounded-lg bg-slate-800 p-2"
            >
              {views.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <button className="rounded-lg bg-sky-200 px-3 text-slate-950">
              Filter
            </button>
          </form>
          <nav
            aria-label="Campaigns"
            className="max-h-64 overflow-auto rounded-xl border border-slate-700 lg:max-h-[950px]"
          >
            {filtered.map(({ a, c }) => (
              <Link
                key={a.id}
                prefetch={false}
                href={link(a.id)}
                aria-current={a.id === selected?.a.id ? "page" : undefined}
                className={
                  "block border-b border-slate-700 p-3 text-sm hover:bg-slate-800 " +
                  (a.id === selected?.a.id ? "bg-teal-900" : "bg-slate-900")
                }
              >
                <strong>{c.company}</strong>
                <span className="mt-1 block text-xs text-slate-300">
                  {a.owner || "Unassigned"} ·{" "}
                  {c.stop
                    ? "Stopped"
                    : c.edits
                      ? "Needs edits"
                      : c.approved + "/" + c.messages.length + " approved"}
                </span>
              </Link>
            ))}
          </nav>
        </aside>
        {selected ? (
          <Detail
            {...selected}
            index={selected.c.messages[step] ? step : 0}
            link={link}
            viewer={user.id}
          />
        ) : (
          <p>No matching campaigns.</p>
        )}
      </div>
    </div>
  );
}
function Detail({
  a,
  c,
  index,
  link,
  viewer,
}: {
  a: Account;
  c: NonNullable<ReturnType<typeof campaign>>;
  index: number;
  link: (id: string, i: number) => string;
  viewer: string;
}) {
  const m = c.messages[index];
  return (
    <section id="draft" className={panel + " min-w-0 space-y-4 scroll-mt-4"}>
      <p className="text-sm text-teal-200">
        {c.path} · {c.topic}
      </p>
      <h2 className="text-2xl font-semibold">{a.profile.company}</h2>
      <Link
        prefetch={false}
        className="block text-sm text-sky-300"
        href={"/portal/staff/sales?active=" + a.id + "#" + a.id}
      >
        {a.owner || "Unassigned"} · Manage owner and research in CRM →
      </Link>
      <div className="rounded-xl bg-slate-950/70 p-4 text-sm">
        <strong>
          {c.route} ·{" "}
          {a.profile.person ||
            a.profile.email ||
            a.campaign_review.contactEmail ||
            "Contact research needed"}
        </strong>
        <p>
          {a.profile.role} · Target role — {a.profile.buyer}
        </p>
        <p className="mt-2 text-amber-200">
          {a.campaign_review.contactEmail
            ? "Staff-recorded inbox. Wording approval only."
            : a.profile.risk}
        </p>
      </div>
      {c.stop && (
        <p className="font-semibold text-amber-200">
          Both paths stopped · {c.stop}
        </p>
      )}
      <nav aria-label="Drafts" className="flex flex-wrap gap-2">
        {c.messages.map((draft, i) => (
          <Link
            prefetch={false}
            className={
              "rounded-lg border p-2 text-xs " +
              (i === index ? "border-teal-300 bg-teal-900" : "border-slate-600")
            }
            key={i}
            href={link(a.id, i)}
          >
            <span className="block">
              {i < 3 ? "Email" : "LinkedIn"} · {draft.state}
            </span>
            <b>{draft.label}</b>
          </Link>
        ))}
      </nav>
      <p className="text-sm">
        {m.when} · {m.state}
        {m.at &&
          " · " +
            (m.by === viewer ? "You" : "Staff") +
            " · " +
            m.at.slice(0, 10)}
      </p>
      <Editor
        key={a.id + "-" + index + "-" + a.revision}
        id={a.id}
        index={index}
        revision={a.revision}
        subject={m.subject}
        body={m.body}
        note={m.note}
        locked={!!c.stop}
      />
      {!c.stop && (
        <details className="border-t border-slate-700 pt-4 text-sm">
          <summary className="cursor-pointer text-amber-200">
            Stop both paths
          </summary>
          <form action={record} className="mt-3 space-y-3">
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="revision" value={a.revision} />
            <input type="hidden" name="index" value={index} />
            <p>
              Stops lock every draft for this account. Opt-out and Do not
              contact also permanently suppress the CRM account. There is no
              resume button.
            </p>
            <select
              aria-label="Reason"
              required
              name="reason"
              defaultValue=""
              className="rounded-lg bg-slate-800 p-2"
            >
              <option value="">Select a reason</option>
              {stops.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <label className="block">
              <input type="checkbox" name="confirm" required /> Confirm stop for{" "}
              {a.profile.company}
            </label>
            <button
              name="action"
              value="stop"
              className="rounded-lg border border-amber-300 p-2"
            >
              Stop campaign
            </button>
          </form>
        </details>
      )}
    </section>
  );
}
