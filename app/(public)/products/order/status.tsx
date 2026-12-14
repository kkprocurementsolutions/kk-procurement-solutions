"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { findProduct, googleSheetsHeading, googleSheetsNote } from "@/src/store/catalog";

type Status = { state: string; slug?: string };

export function OrderStatus() {
  const sessionId = useSearchParams().get("session_id") ?? "";
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<Status>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const linkToken = location.hash.slice(1);
    async function check(retries: number) {
      try {
        const response = await fetch("/api/store/order", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, token: linkToken }), signal: controller.signal,
        });
        const result: Status = await response.json();
        setToken(linkToken);
        setStatus(result);
        if (result.state === "pending" && retries > 0) timer = setTimeout(() => check(retries - 1), 2500);
      } catch {
        if (!controller.signal.aborted) setStatus({ state: "unavailable" });
      }
    }
    void check(12);
    return () => { controller.abort(); if (timer) clearTimeout(timer); };
  }, [sessionId, attempt]);

  const product = findProduct(status.slug);
  if (status.state === "ready" && product) return <div className="mt-6">
    <p className="text-lg text-slate-800">{sessionId.startsWith("cs_live_") ? "Payment" : "Test payment"} confirmed for {product.name}.</p>
    <p className="mt-3 break-all text-sm text-slate-700">Order reference {sessionId}</p>
    <button type="button" disabled={downloading} onClick={async () => {
      setDownloading(true);
      setDownloadError("");
      try {
        const response = await fetch("/api/store/download", {
          method: "POST",
          body: new URLSearchParams({ sessionId, token }),
        });
        if (!response.ok) throw new Error("Download unavailable");
        const url = URL.createObjectURL(await response.blob());
        const link = document.createElement("a");
        link.href = url;
        link.download = `${product.slug}.zip`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        setDownloadError("Could not download your files. Try again or contact support with your order reference.");
      } finally {
        setDownloading(false);
      }
    }} className="mt-6 rounded-lg bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800 disabled:opacity-60">
      {downloading ? "Preparing download…" : "Download Excel ZIP"}
    </button>
    {downloadError && <p className="mt-3 text-sm text-red-800" role="alert">{downloadError}</p>}
    <details className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800">
      <summary className="cursor-pointer font-semibold">{googleSheetsHeading}</summary>
      <p className="mt-2 leading-6">{googleSheetsNote}</p>
    </details>
  </div>;
  const messages: Record<string, string> = {
    loading: "Checking your order…",
    pending: "We’re waiting for the payment confirmation. You can check again or use the link in your confirmation email.",
    denied: "Open the secure link from your purchase confirmation email.",
    expired: "Download access has expired or has been withdrawn. Contact support with your order reference.",
    unavailable: "The order service is temporarily unavailable.",
  };
  return <div className="mt-6" role="status">
    <p className="text-slate-800">{messages[status.state] ?? messages.unavailable}</p>
    {["pending", "unavailable"].includes(status.state) &&
      <button type="button" onClick={() => setAttempt(value => value + 1)} className="mt-4 text-blue-800 underline">Check again</button>}
  </div>;
}
