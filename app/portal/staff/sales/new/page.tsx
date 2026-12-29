import Link from "next/link";
import { redirect } from "next/navigation";
import { access } from "../access";

const path = "/portal/staff/sales";
export const metadata = {
  title: "Add prospect",
  robots: { index: false, follow: false },
};
const fields = [
  ["company", "Company", 120],
  ["email", "Published business email", 200],
  ["source", "Company contact page", 500],
  ["topic", "Sourcing opportunity", 120],
  ["buyer", "Target role", 100],
  ["research", "Research notes", 1000],
  ["subject", "Subject", 150],
  ["body", "Opening email", 2200],
] as const;

async function create(form: FormData) {
  "use server";
  const { db, user } = await access(true);
  const fail = (reason: string): never =>
    redirect(path + "/new?error=" + reason);
  const values = fields.map(([key, , limit]) => {
    const value = String(form.get(key) ?? "")
      .trim()
      .replaceAll("\r\n", "\n");
    if (
      !value ||
      value.length > limit ||
      value.includes("\0") ||
      (key !== "body" && /[\r\n]/.test(value))
    )
      return fail("invalid");
    return value;
  });
  const [company, address, source, topic, buyer, notes, subject, body] = values;
  const email = address.toLowerCase();
  if (
    !/^[^@\s,;]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) ||
    !URL.canParse(source)
  )
    return fail("invalid");
  const domain = email.split("@")[1],
    url = new URL(source);
  const host = (v: string) => v.replace(/^www\./, "");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    host(url.hostname) !== domain
  )
    return fail("invalid");
  const { data, error } = await db
    .from("kk_sales_accounts")
    .select("id,profile");
  if (error || !data || !data.length) return fail("read");
  const names = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (
    data.some(
      ({ profile: p }) =>
        names(p.company) === names(company) ||
        p.email?.toLowerCase().endsWith("@" + domain) ||
        (p.source &&
          URL.canParse(p.source) &&
          host(new URL(p.source).hostname) === domain),
    )
  )
    return fail("duplicate");
  const rank = Math.max(...data.map((r) => Number(r.profile.rank) || 0)) + 1;
  const id =
    "S" +
    (1 +
      Math.max(
        50,
        ...data.map((r) => (/^S\d+$/.test(r.id) ? Number(r.id.slice(1)) : 0)),
      ));
  const at = new Date().toISOString();
  const { error: write } = await db.from("kk_sales_accounts").insert({
    id,
    profile: {
      company,
      rank,
      email,
      source,
      buyer,
      openingTopic: topic,
      authorized: false,
      status: "Find buyer",
      person: "",
      role: "",
      channel: "Shared inbox",
      mx: "Mail routing unverified",
      observed: at.slice(0, 10),
      risk: "Shared inbox. Purchasing authority unconfirmed.",
    },
    stage: "Review",
    owner: "",
    task: "Review opening email · " + topic,
    notes,
    revision: 0,
    updated_by: user.id,
    campaign_review: {
      draftOnly: true,
      items: {
        0: {
          body,
          subject,
          note: "Shared inbox. Wording review only.",
          state: "Pending",
          at,
          by: user.id,
        },
      },
    },
  });
  if (write)
    return fail(
      write.code === "23505"
        ? "duplicate"
        : write.code === "42501"
          ? "permission"
          : "write",
    );
  redirect(path + "/campaigns?account=" + id + "&step=0#draft");
}
export default async function New({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await access();
  const { error } = await searchParams;
  return (
    <main className="max-w-3xl mx-auto space-y-4 text-white">
      <Link href={path}>← Sales CRM</Link>
      <h1 className="text-2xl font-semibold">
        Add supplier discovery prospect
      </h1>
      <p>
        Staff review only. Use a company contact page on the same domain as the
        shared inbox. Nothing will be sent or scheduled.
      </p>
      {error && (
        <p role="alert">
          {error === "duplicate"
            ? "Check the CRM for an existing account before retrying."
            : error === "permission"
              ? "Database access does not allow new accounts."
              : error === "invalid"
                ? "Check the fields and company domain."
                : "Could not save. Check the CRM before retrying."}
        </p>
      )}
      <form action={create} className="space-y-3">
        {fields.map(([name, label, maxLength]) => {
          const props = {
            name,
            required: true,
            maxLength,
            className:
              "block w-full rounded border border-slate-600 p-2 bg-slate-900",
          };
          return (
            <label key={name} className="block">
              {label}
              {name === "body" || name === "research" ? (
                <textarea {...props} rows={name === "body" ? 14 : 3} />
              ) : (
                <input
                  {...props}
                  type={
                    name === "email"
                      ? "email"
                      : name === "source"
                        ? "url"
                        : "text"
                  }
                />
              )}
            </label>
          );
        })}
        <button className="rounded bg-teal-300 text-slate-950 p-3">
          Save prospect and pending draft
        </button>
      </form>
    </main>
  );
}
