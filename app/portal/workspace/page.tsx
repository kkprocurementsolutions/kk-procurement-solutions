import {sandboxOrigin} from "@/src/price/model";
import Link from "next/link";
import { signOut } from "@/app/portal/actions";
import { OrganizationForm } from "@/components/portal/forms";
import { isFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { requirePortalUser } from "@/src/procurement/portal-session";

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<{ signout?: string }> }) {
  const { client, user } = await requirePortalUser();
  const { data, error } = await client.from("organizations").select("id, name").order("name");

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-4xl font-bold tracking-tight">Your workspaces</h1>
        <div className="flex flex-wrap items-center gap-3">
          {isFulfillmentStaff(user.id) && (
            <Link href="/portal/staff" className="text-sm font-semibold text-sky-300 hover:underline">Staff dashboard</Link>
          )}
          {sandboxOrigin(process.env) && <Link href="/portal/price-increase" className="text-teal-300">Price Increase Analyzer · Sandbox</Link>}
        <Link href="/portal/account" className="text-sm font-semibold text-sky-300 hover:underline">Sign-in settings</Link>
          <form action={signOut}>
            <button className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:border-sky-400">Sign out</button>
          </form>
        </div>
      </div>
      {(await searchParams).signout === "failed" && <p role="alert" className="mt-4 text-red-300">Sign-out failed. Try again.</p>}
      {error && <p role="alert" className="mt-4 text-red-300">Workspaces could not be loaded. Refresh to try again.</p>}
      {data?.length === 0 && (
        <section className="mt-8 max-w-xl rounded-xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
          <h2 className="text-xl font-semibold">Set up your company workspace</h2>
          <p className="mt-2 text-slate-300">Save sourcing requirements and pick up your drafts here.</p>
          <OrganizationForm />
        </section>
      )}
      {!!data?.length && (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {data.map((organization) => (
            <li key={organization.id}>
              <Link href={`/portal/workspace/${organization.id}`} className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-6 font-semibold hover:border-sky-400">
                <span className="min-w-0 break-words">{organization.name}</span>
                <span aria-hidden="true" className="shrink-0 text-sky-300">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
