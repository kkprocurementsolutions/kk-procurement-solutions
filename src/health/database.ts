import "server-only";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { portalConfig } from "@/src/procurement/portal-config";
export function healthDatabase() {
  if (
    process.env.VERCEL_ENV !== "production" ||
    process.env.VERCEL_PROJECT_ID !== "prj_gHOMgz1YbaYflrSngYV2ScKMpLwl" ||
    portalConfig()?.url.replace(/\/$/, "") !==
      "https://wugnlrrdohzuvcacrmhf.supabase.co"
  )
    return null;
  return portalServerDatabase();
}
