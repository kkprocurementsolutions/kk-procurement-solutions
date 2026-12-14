import type { MetadataRoute } from "next";
import { site, standaloneProducts } from "@/src/store/catalog";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/about", "/services", "/industries", "/managed-sourcing-partnerships", "/contact", "/blog",
    "/tools", "/tools/landed-cost-calculator", "/products/policies",
    ...standaloneProducts.map(product => `/products/${product.slug}`),
  ].map(path => ({ url: site + path }));
}
