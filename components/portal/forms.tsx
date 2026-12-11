"use client";

import { useActionState, useState, type ReactNode } from "react";
import { createOrganization, sendCode, verifyCode } from "@/app/portal/actions";
import { intakeFields } from "@/src/procurement/intake";

const inputStyle = "mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-white focus:border-sky-400";
const buttonStyle = "mt-4 rounded-lg bg-blue-600 px-4 py-2 font-semibold hover:bg-blue-500 disabled:opacity-50";

function Feedback({ children }: { children?: ReactNode }) {
  return children ? <p role="alert" className="mt-3 text-sm text-red-300">{children}</p> : null;
}

export function EmailForm({ mode }: { mode: "signin" | "signup" }) {
  const [state, action, pending] = useActionState(sendCode, {});
  if (state.email) return <CodeForm email={state.email} />;

  return (
    <form action={action} className="mt-6 max-w-sm">
      <input type="hidden" name="mode" value={mode} />
      <label className="block">Work email
        <input name="email" className={inputStyle} type="email" autoComplete="email" maxLength={254} required />
      </label>
      <Feedback>{state.error}</Feedback>
      <button className={buttonStyle} disabled={pending}>Email me a code</button>
    </form>
  );
}

function CodeForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(verifyCode, {});

  return (
    <form action={action} className="mt-6 max-w-sm">
      <p className="mb-4 text-sm text-slate-300">If this address can sign in, a code will arrive at {email}.</p>
      <input type="hidden" name="email" value={email} />
      <label className="block">Email code
        <input name="code" className={inputStyle} inputMode="numeric" pattern="[0-9]{6,10}" autoComplete="one-time-code" required />
      </label>
      <Feedback>{state.error}</Feedback>
      <button className={buttonStyle} disabled={pending}>Verify code</button>
      <a className="ml-4 text-sm text-blue-300 underline" href="">Start again</a>
    </form>
  );
}

export function OrganizationForm() {
  const [state, action, pending] = useActionState(createOrganization, {});
  return (
    <form action={action} className="mt-6 max-w-sm">
      <label className="block">Company name
        <input name="name" className={inputStyle} autoComplete="organization" minLength={2} maxLength={120} required />
      </label>
      <Feedback>{state.error}</Feedback>
      <button className={buttonStyle} disabled={pending}>Create workspace</button>
    </form>
  );
}

type SaveAction = (state: { error?: string }, form: FormData) => Promise<{ error?: string }>;

export function DraftForm({ initial, save }: { initial: Record<string, string>; save: SaveAction }) {
  const [state, action, pending] = useActionState(save, {});
  const [values, setValues] = useState(initial);

  return (
    <form action={action} className="mt-8">
      <div className="grid gap-5 rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-7 md:grid-cols-2">
        {intakeFields.map((field) => {
          const binding = {
            name: field.name,
            maxLength: field.maxLength,
            value: values[field.name] ?? "",
            onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
              const value = event.target.value;
              setValues((current) => ({ ...current, [field.name]: value }));
            },
          };
          return <label key={field.name} className={field.name === "product_description" ? "block text-sm md:col-span-2" : "block text-sm"}>
            {field.label}
            {"multiline" in field ? (
              <textarea {...binding} className={inputStyle} rows={3} />
            ) : (
              <input {...binding} className={inputStyle} />
            )}
          </label>;
        })}
      </div>
      <Feedback>{state.error}</Feedback>
      <button className={buttonStyle} disabled={pending}>Save draft</button>
    </form>
  );
}

export function SubmissionForm({ submit }: { submit: SaveAction }) {
  const [state, action, pending] = useActionState(submit, {});
  return (
    <form action={action} className="mt-7 rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-7">
      <label className="flex items-start gap-3 text-sm leading-relaxed text-slate-200">
        <input type="checkbox" name="authorizedToShare" className="mt-1 size-4 shrink-0" required />
        <span>My business is authorized to share these details with KK Procurement Solutions.</span>
      </label>
      <Feedback>{state.error}</Feedback>
      <button className={buttonStyle} disabled={pending}>{pending ? "Submitting…" : "Submit for review"}</button>
    </form>
  );
}

export function ReportCheckoutForm({ start, live }: { live: boolean; start: (state: { error?: string }) => Promise<{ error?: string }> }) {
  const [state, action, pending] = useActionState(start, {});
  return (
    <form action={action}>
      <Feedback>{state.error}</Feedback>
      <button className={buttonStyle} disabled={pending}>
        {pending ? "Opening Stripe…" : live ? "Continue to Stripe checkout" : "Continue to test checkout"}
      </button>
    </form>
  );
}
