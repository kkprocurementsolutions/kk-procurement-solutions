import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { portalConfig } from "@/src/procurement/portal-config";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const config = portalConfig();
  if (config) {
    const client = createServerClient(config.url, config.key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(updates) {
          for (const { name, value } of updates) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of updates) {
            response.cookies.set(name, value, { ...options, httpOnly: true, sameSite: "lax", path: "/", secure: process.env.VERCEL === "1" || options.secure });
          }
        },
      },
    });
    await client.auth.getClaims();
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: "/portal/:path*" };
