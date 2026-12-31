"use client";
import { useEffect } from "react";
import { source, clicks } from "@/src/growth/model";
const paths: Record<string, string> = {
  "/supplier-discovery": clicks[2],
  "/procurement-savings-assessment": clicks[3],
  "/samples/kk-sourcing-report-golf-caps.pdf": clicks[4],
  "/samples/kk-savings-assessment-furniture.pdf": clicks[5],
};
export function signal(value: string) {
  if (
    process.env.NEXT_PUBLIC_KK_GROWTH !== "true" ||
    navigator.doNotTrack === "1"
  )
    return;
  void fetch("/api/conversions", {
    method: "POST",
    body: value,
    keepalive: true,
  }).catch(() => {});
}
export function Conversions() {
  useEffect(() => {
    if (
      process.env.NEXT_PUBLIC_KK_GROWTH !== "true" ||
      navigator.doNotTrack === "1"
    )
      return;
    if (!document.cookie.includes("kk_source=")) {
      const channel = source(
        document.referrer,
        new URLSearchParams(location.search).get("utm_medium") || "",
        location.origin,
      );
      document.cookie =
        "kk_source=" +
        channel +
        "; Path=/; Max-Age=2592000; Secure; SameSite=Lax";
    }
    function click(e: MouseEvent) {
      const link = e.target instanceof Element ? e.target.closest("a") : null;
      if (!link || link.origin !== location.origin) return;
      if (
        link.pathname === "/portal/workspace" ||
        (link.pathname === "/portal" &&
          new URL(link.href).searchParams.get("mode") === "signup")
      ) {
        if (location.pathname === "/supplier-discovery") signal(clicks[6]);
        if (location.pathname === "/procurement-savings-assessment")
          signal(clicks[7]);
      }
      const event = paths[link.pathname];
      if (event) signal(event);
    }
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, []);
  return null;
}
