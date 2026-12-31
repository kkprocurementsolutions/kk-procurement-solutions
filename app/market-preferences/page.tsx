"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
export default function Preferences() {
  const [token, set] = useState("");
  const [status, update] = useState("");
  useEffect(() => {
    const load = () => set(window.location.hash.slice(1));
    const frame = requestAnimationFrame(load);
    window.addEventListener("hashchange", load);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", load);
    };
  }, []);
  const stop = token.includes(".");
  return (
    <main style={{ maxWidth: 540, margin: "12vh auto", padding: 20 }}>
      <p>KK Procurement Solutions</p>
      <h1>Market email preferences</h1>
      {status === "done" ? (
        <p role="status">
          {stop ? "You have unsubscribed." : "Your selections are confirmed."}
        </p>
      ) : (
        <>
          <button
            disabled={!token || status === "busy"}
            style={{ padding: 16, cursor: "pointer" }}
            onClick={async () => {
              update("busy");
              try {
                const r = await fetch("/api/market-alerts", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ token }),
                });
                update(r.ok ? "done" : "error");
              } catch {
                update("error");
              }
            }}
          >
            {stop
              ? "Unsubscribe from all market updates"
              : "Confirm my market updates"}
          </button>
          {status === "error" && (
            <p role="alert">
              This link may have expired. Request a new link or contact our
              team.
            </p>
          )}
        </>
      )}
      <p>
        <Link style={{ color: "#5eead4" }} href="/market-intelligence">
          Choose indicators
        </Link>
      </p>
    </main>
  );
}
