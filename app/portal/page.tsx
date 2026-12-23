import { reviewPath } from "@/src/procurement/staff-review";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PasswordLogin } from "@/components/portal/password-forms";
import { EmailForm } from "@/components/portal/forms";
import { portalClient } from "@/src/procurement/portal-session";

export default async function PortalPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; review?:string }>;
}) {
  const {mode,review:target}=await searchParams;
  const review=reviewPath(target)?target:undefined;
  const client = await portalClient();
  if (!client) {
    return (
      <>
        <h1 className="text-4xl font-bold">Customer portal</h1>
        <p className="mt-4 text-slate-300">The portal is in development.</p>
        <Link
          href="/contact"
          className="mt-4 inline-block text-blue-300 underline"
        >
          Ask about the pilot
        </Link>
      </>
    );
  }

  const {
    data: { user },
  } = await client.auth.getUser();
  if (user?.email_confirmed_at && !user.is_anonymous)
    redirect(reviewPath(review) ?? "/portal/workspace");


  const screen =
    mode === "signup" || mode === "code" || mode === "reset"
      ? mode
      : "password";
  const [title, subtitle] = {
    password: [
      "Welcome back",
      "Sign in to manage sourcing requests and reports.",
    ],
    signup: [
      "Create your account",
      "Verify your work email, then choose a password. You can add a username after verification.",
    ],
    code: ["Sign in by email", "Use a one-time code instead of your password."],
    reset: [
      "Set or reset password",
      "Enter your account email. We’ll send a code to verify it before you choose a new password.",
    ],
  }[screen];
  return (
    <section className="mx-auto max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 sm:p-10">
      <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sky-300">
        Customer portal
      </p>
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-300">{subtitle}</p>
      {screen === "password" ? (
        <PasswordLogin review={review} />
      ) : (
        <EmailForm review={review} key={screen} mode={screen === "code" ? "signin" : screen} />
      )}
      <nav className="mt-5 flex flex-wrap justify-between gap-4 text-sm font-medium text-sky-300">
        {screen !== "password" && (
          <Link href={review?"/portal?review="+review:"/portal"}>Sign in with password</Link>
        )}
        {screen !== "reset" && (
          <Link href="/portal?mode=reset">Set or reset password</Link>
        )}
        {screen !== "code" && (
          <Link href={"/portal?mode=code"+(review?"&review="+review:"")}>Use an email code</Link>
        )}
      </nav>
      {screen !== "signup" && (
        <p className="mt-6 border-t border-slate-700 pt-5 text-sm text-slate-300">
          New to KK?{" "}
          <Link
            className="font-semibold text-sky-300"
            href="/portal?mode=signup"
          >
            Create an account
          </Link>
        </p>
      )}
    </section>
  );
}
