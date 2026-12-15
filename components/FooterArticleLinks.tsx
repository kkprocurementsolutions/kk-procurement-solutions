"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const articles = [
  ["/blog", "Procurement Resources"],
  ["/blog?topic=supplier-cost-reduction", "Supplier Cost Reduction"],
  ["/blog?topic=strategic-sourcing", "Strategic Sourcing"],
  ["/blog?topic=procurement-strategy", "Procurement Strategy"],
];

export default function FooterArticleLinks() {
  const pathname = usePathname();
  if (pathname === "/tools" || pathname === "/tools/") return null;

  return articles.map(([href, label]) => (
    <li key={href}>
      <Link href={href} className="hover:text-blue-400">
        {label}
      </Link>
    </li>
  ));
}
