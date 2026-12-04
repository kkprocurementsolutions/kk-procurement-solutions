import Link from "next/link";
import { signOut } from "@/app/portal/actions";
import { OrganizationForm } from "@/components/portal/forms";
import { requirePortalUser } from "@/src/procurement/portal-session";

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<{ signout?: string }> }) {
  const { client } = await requirePortalUser();
  const { data, error } = await client.from("organizations").select("id, name").order("name");

  return (
    <>
      <h1 className="text-4xl font-bold">Your workspaces</h1>
      {(await searchParams).signout === "failed" && <p role="alert" className="mt-4 text-red-300">Sign-out failed. Try again.</p>}
      {error && <p role="alert" className="mt-4 text-red-300">Workspaces could not be loaded. Refresh to try again.</p>}
      {data?.length === 0 && <OrganizationForm />}
      {!!data?.length && (
        <ul className="mt-6 space-y-3">
          {data.map((organization) => (
            <li key={organization.id}>
              <Link href={`/portal/workspace/${organization.id}`} className="text-blue-300 underline">{organization.name}</Link>
            </li>
          ))}
        </ul>
      )}
      <form action={signOut}><button className="mt-8 text-sm text-slate-300 underline">Sign out</button></form>
    </>
  );
}
