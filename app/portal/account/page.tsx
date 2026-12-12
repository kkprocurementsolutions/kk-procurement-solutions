import Link from "next/link";
import { requirePortalUser } from "@/src/procurement/portal-session";
import { UsernameForm } from "@/components/portal/password-forms";
import { EmailForm } from "@/components/portal/forms";

export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { client, user } = await requirePortalUser();
  const { data, error } = await client
    .from("portal_usernames")
    .select("username")
    .maybeSingle();
  const { saved } = await searchParams;
  return (
    <section className="mx-auto max-w-lg">
      <Link className="text-sky-300" href="/portal/workspace">
        ← Your workspaces
      </Link>
      <h1 className="mt-6 text-3xl font-bold">Sign-in settings</h1>
      <p className="mt-2 break-all text-slate-300">{user.email}</p>
      {saved === "failed" && (
        <p role="alert" className="mt-5 text-amber-200">
          Email verified, but the password couldn’t be saved. Open Set or change
          password below to retry with a fresh code and a different password.
        </p>
      )}
      {saved === "password" && (
        <p role="status" className="mt-5 text-emerald-300">
          Password saved. You can now sign in with your email or a username.
        </p>
      )}
      <div className="mt-6 rounded-xl border border-slate-700 bg-slate-900 p-6">
        <h2 className="text-xl font-semibold">Username</h2>
        {error ? (
          <p role="alert">Couldn’t load your username.</p>
        ) : data ? (
          <p className="mt-3 break-all">{data.username}</p>
        ) : (
          <>
            <p className="mt-2 text-slate-300">
              Optional. Your email will always work for sign-in.
            </p>
            <UsernameForm />
          </>
        )}
      </div>
      <details className="mt-5 rounded-xl border border-slate-700 p-5">
        <summary className="cursor-pointer font-semibold">
          Set or change password
        </summary>
        <p className="mt-3 text-sm text-slate-300">
          Verify your email with a fresh code to set a new password.
        </p>
        <EmailForm mode="reset" accountEmail={user.email} />
      </details>
    </section>
  );
}
