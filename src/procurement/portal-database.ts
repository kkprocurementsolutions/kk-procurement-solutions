import "server-only";

import { createClient } from "@supabase/supabase-js";
import { portalConfig } from "./portal-config";

export function portalServerDatabase() {
  const portal = portalConfig();
  const key = process.env.KK_PROCUREMENT_SUPABASE_SECRET_KEY;
  if (!portal || !key || key === portal.key) return null;

  return createClient(portal.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
