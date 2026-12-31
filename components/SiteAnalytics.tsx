"use client";

import { Conversions } from "./Conversions";
import { Analytics } from "@vercel/analytics/next";
import { usePathname } from "next/navigation";
import MicrosoftClarity from "./MicrosoftClarity";

export function SiteAnalytics() {
  const pathname = usePathname();
  if (pathname === "/products/order") return null;
  return <><Conversions /><Analytics /><MicrosoftClarity /></>;
}
