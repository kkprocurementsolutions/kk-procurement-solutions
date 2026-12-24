import type { MetadataRoute } from "next";
import { site, standaloneProducts } from "@/src/store/catalog";

import { client } from "@/sanity/lib/client";
import { savingsIntakeTable } from "@/src/procurement/portal-config";
import {
  publishedPost,
  articlePaths,
  eligible,
  assessment,
} from "@/src/seo/public";
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slugs = await client.fetch<string[]>(
    `*[${publishedPost}].slug.current`,
    {},
    { perspective: "published", next: { revalidate: 3600 } },
  );
  return [
    "/",
    "/about",
    "/services",
    "/industries",
    "/managed-sourcing-partnerships",
    "/contact",
    "/blog",
    "/supplier-discovery",
    "/supplier-discovery/sample-report",
    "/how-it-works",
    "/ai-procurement",
    "/tools",
    "/tools/landed-cost-calculator",
    "/products/policies",
    ...standaloneProducts.map((product) => `/products/${product.slug}`),
    "/pricing",
    ...articlePaths(slugs),
    ...(eligible(savingsIntakeTable()) ? [assessment] : []),
  ].map((path) => ({ url: site + path }));
}
