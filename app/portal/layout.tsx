import type { Metadata } from "next";
import Link from "next/link";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "Customer Portal", template: "%s | KK Procurement Solutions" },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-white">
        <header className="border-b border-slate-800">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
            <Link href="/portal" className="flex items-center gap-3 font-semibold">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-600 text-sm">KK</span>
              KK Procurement Solutions
            </Link>
            <span className="hidden text-sm text-slate-400 sm:inline">Customer portal</span>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">{children}</main>
      </body>
    </html>
  );
}
