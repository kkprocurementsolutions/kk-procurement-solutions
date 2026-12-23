import { createServerClient } from "@supabase/ssr";
import { reviewPath } from "./staff-review";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { portalConfig } from "./portal-config";

export async function portalClient(writable = false) {
  const config = portalConfig();
  if (!config) return null;

  const cookieStore = await cookies();
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(updates) {
        if (!writable) return; // Proxy refreshes cookies before Server Components render.
        for (const { name, value, options } of updates) {
          cookieStore.set(name, value, { ...options, httpOnly: true, sameSite: "lax", path: "/", secure: process.env.VERCEL === "1" || options.secure });
        }
      },
    },
  });
}

export async function requirePortalUser(writable = false, review = "") {
  const client = await portalClient(writable);
  if (!client) redirect("/portal");
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user || user.is_anonymous || !user.email_confirmed_at) redirect(reviewPath(review) ? "/portal?review=" + review : "/portal");
  return { client, user };
}
