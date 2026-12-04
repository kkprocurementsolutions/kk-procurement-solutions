import type { Metadata } from "next";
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
          <p className="mx-auto max-w-5xl px-6 py-5 font-semibold">KK Procurement Solutions</p>
        </header>
        <main className="mx-auto max-w-5xl px-6 py-14">{children}</main>
      </body>
    </html>
  );
}
