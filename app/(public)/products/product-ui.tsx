"use client";

import Link from "next/link";
import { track } from "@vercel/analytics";
import { useEffect, useState } from "react";
import { sourceTag, termsVersion } from "@/src/store/catalog";

function attribution() {
  const fromCalculator = new URLSearchParams(location.search).get("source") === sourceTag;
  try {
    if (fromCalculator) sessionStorage.setItem("kk-store-source", sourceTag);
    if (sessionStorage.getItem("kk-store-source") === sourceTag) return sourceTag;
  } catch {
    // Browser storage is optional. The direct referral still works.
  }
  return fromCalculator ? sourceTag : "store";
}

export function ProductView({ slug }: { slug: string }) {
  useEffect(() => {
    const source = attribution();
    track("store_product_view", { product: slug, source });
  }, [slug]);
  return null;
}

export function ProductLink({ slug, children, className, source = "store" }: {
  slug: string; children: React.ReactNode; className?: string; source?: "store" | typeof sourceTag;
}) {
  return <Link className={className} href={`/products/${slug}${source === sourceTag ? "?source=free-calculator" : ""}`}
    onClick={() => track("store_product_cta", { product: slug, source: source === sourceTag ? sourceTag : attribution() })}>{children}</Link>;
}

export function BuyProduct({ slug, price, enabled, live }: { live: boolean; slug: string; price: string; enabled: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  if (!enabled) return <p className="mt-6 text-sm text-slate-300">Checkout is currently unavailable.</p>;

  return <form className="mt-6 flex flex-col items-start gap-4" onSubmit={async event => {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    const source = attribution();
    track("store_product_cta", { product: slug, source });
    try {
      const response = await fetch("/api/store/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, source, termsVersion }),
      });
      const result = await response.json();
      if (!response.ok || !result.url) throw new Error("Checkout unavailable");
      track("store_checkout_started", { product: slug, source });
      window.location.assign(result.url);
    } catch {
      setError("Could not start checkout. Please try again.");
      setPending(false);
    }
  }}>
    <label className="flex items-start gap-2 text-sm text-slate-200">
      <input type="checkbox" required className="mt-1 accent-sky-500" />
      <span>I accept the <Link href="/products/policies" className="underline">digital product license and refund policy</Link>.</span>
    </label>
    <button disabled={pending} type="submit" className="rounded-lg bg-sky-400 px-6 py-3 font-bold text-slate-950 hover:bg-sky-300 disabled:opacity-60">
      {pending ? "Opening checkout…" : `${live ? "Buy now" : "Test checkout"} · ${price}`}
    </button>
    <p className="text-xs text-slate-300">{live ? "Secure payment through Stripe. Download your ZIP within 30 days." : "Stripe test mode. Use test card data only."}</p>
    {error && <p role="alert" className="text-sm text-red-200">{error}</p>}
  </form>;
}
