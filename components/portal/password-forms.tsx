"use client";
import { useActionState } from "react";
import { claimUsername, passwordLogin } from "@/app/portal/password-actions";

const field =
  "mt-2 block w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-3 text-white focus:outline-sky-400";
const button =
  "w-full rounded-lg bg-sky-300 px-4 py-3 font-semibold text-slate-950 hover:bg-sky-200 disabled:opacity-60";
export function PasswordLogin({review}:{review?:string}) {
  const [error, action, pending] = useActionState(passwordLogin, "");
  return (
    <form action={action} className="mt-6 space-y-5">
      {review && <input type="hidden" name="review" value={review} />}
      <label className="block">
        Email or username
        <input
          name="identifier"
          required
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="username"
          maxLength={254}
          className={field}
        />
      </label>
      <label className="block">
        Password
        <input
          type="password"
          name="password"
          required
          autoComplete="current-password"
          maxLength={1024}
          className={field}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-amber-200">
          {error}
        </p>
      )}
      <button className={button} disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
export function UsernameForm() {
  const [error, action, pending] = useActionState(claimUsername, "");
  return (
    <form action={action} className="mt-5 space-y-4">
      <label className="block">
        Choose a username
        <input
          name="username"
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          pattern="[A-Za-z][A-Za-z0-9_]{2,29}"
          minLength={3}
          maxLength={30}
          aria-describedby="name-help"
          className={field}
        />
      </label>
      <p id="name-help" className="text-sm text-slate-300">
        Use 3–30 letters, numbers or underscores. Start with a letter.
        Capitalization doesn’t matter.
      </p>
      <label className="block text-sm">
        <input type="checkbox" name="confirm" required /> I understand my
        username is permanent.
      </label>
      {error && (
        <p role="alert" className="text-sm text-amber-200">
          {error}
        </p>
      )}
      <button className={button} disabled={pending}>
        Save username
      </button>
    </form>
  );
}
