import Link from "next/link";
import { redirect } from "next/navigation";
import { EmailForm } from "@/components/portal/forms";
import { portalClient } from "@/src/procurement/portal-session";

export default async function PortalPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const client = await portalClient();
  if (!client) {
    return (
      <>
        <h1 className="text-4xl font-bold">Customer portal</h1>
        <p className="mt-4 text-slate-300">The portal is in development.</p>
        <Link href="/contact" className="mt-4 inline-block text-blue-300 underline">Ask about the pilot</Link>
      </>
    );
  }

  const { data: { user } } = await client.auth.getUser();
  if (user?.email_confirmed_at && !user.is_anonymous) redirect("/portal/workspace");

  const mode = (await searchParams).mode === "signup" ? "signup" : "signin";
  return (
    <>
      <h1 className="text-4xl font-bold">{mode === "signup" ? "Create your account" : "Customer sign-in"}</h1>
      <EmailForm key={mode} mode={mode} />
      <Link href={mode === "signup" ? "/portal" : "/portal?mode=signup"} className="mt-6 inline-block text-blue-300 underline">
        {mode === "signup" ? "Sign in to an existing account" : "Create an account"}
      </Link>
    </>
  );
}
