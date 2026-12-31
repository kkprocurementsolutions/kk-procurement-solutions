import { indicators } from "@/src/markets/data";
import glossary from "@/src/seo/glossary.json";
import suppliers from "@/src/seo/suppliers.json";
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

// Read the published dataset at request time, independently of the deployment.
export const dynamic = "force-dynamic";
const origin = client.withConfig({ useCdn: false, perspective: "published" });

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await origin.fetch<{ slug: string; _updatedAt: string }[]>(
    `*[${publishedPost}]{"slug": slug.current, _updatedAt}`,
    {},
    { cache: "no-store" },
  );
  const dates = new Map(posts.map(post => [post.slug, post._updatedAt]));
  const pages = [
    "/",
    "/about",
    "/market-intelligence",
    ...indicators.map(({ slug }) => `/market-intelligence/${slug}`),
    "/glossary",
    ...glossary.map(term => `/glossary/${term.slug}`),
    ...[...suppliers.categories, ...suppliers.profiles].map(page => `/suppliers/${page.path}`),
    "/services",
    "/industries",
    "/managed-sourcing-partnerships",
    "/contact",
    "/supplier-discovery",
    "/supplier-discovery/sample-report",
    "/how-it-works",
    "/ai-procurement",
    "/tools",
    "/procurement-health-score",
    "/tools/landed-cost-calculator",
    "/products/policies",
    ...standaloneProducts.map((product) => `/products/${product.slug}`),
    "/pricing",
    ...(eligible(savingsIntakeTable()) ? [assessment] : []),
  ].map((path) => ({ url: site + path }));
  const articles = articlePaths([...dates.keys()]).map(path => ({
    url: site + path,
    lastModified: dates.get(path.slice("/blog/".length)),
  }));
  return [...pages, ...articles];
}
