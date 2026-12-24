import type { MetadataRoute } from "next";
import { site } from "@/src/store/catalog";
export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV !== "production")
    return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: site + "/sitemap.xml",
  };
}
