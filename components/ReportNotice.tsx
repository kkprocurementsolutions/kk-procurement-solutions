import Link from "next/link";
import { reportCheckoutConfig } from "@/src/procurement/stripe-checkout";

export default function ReportNotice() {
  return (
    <p className="mt-5 max-w-xl border-l-2 border-sky-400 pl-4 text-sm leading-6 text-slate-300">
      {reportCheckoutConfig(true)
        ? "Submit your brief for free. Payment follows scope approval."
        : "We’re accepting briefs for review. Checkout is currently closed, and no payment is due."}
      {" "}Already registered? <Link className="text-sky-300 underline" href="/portal" prefetch={false}>Sign in</Link>
    </p>
  );
}
