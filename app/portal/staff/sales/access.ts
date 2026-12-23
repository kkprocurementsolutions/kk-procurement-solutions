import "server-only";

import { notFound } from "next/navigation";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { portalConfig } from "@/src/procurement/portal-config";

export async function access(write = false) {
  const user = await requireFulfillmentStaff(write);
  if (
    process.env.VERCEL_ENV !== "production" ||
    process.env.VERCEL_PROJECT_ID !== "prj_gHOMgz1YbaYflrSngYV2ScKMpLwl" ||
    portalConfig()?.url.replace(/\/$/, "") !==
      "https://wugnlrrdohzuvcacrmhf.supabase.co"
  )
    notFound();
  const db = portalServerDatabase();
  if (!db) notFound();
  return { user, db };
}
