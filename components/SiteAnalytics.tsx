"use client";

import { Analytics } from "@vercel/analytics/next";
import { usePathname } from "next/navigation";
import MicrosoftClarity from "./MicrosoftClarity";

export function SiteAnalytics() {
  const pathname = usePathname();
  if (pathname === "/products/order") return null;
  return <><Analytics /><MicrosoftClarity /></>;
}
