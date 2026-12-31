import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { categories, profiles } from "@/src/seo/suppliers.json";
import { Catalog } from "../catalog";
import "../catalog.css";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return [...categories, ...profiles].map(({ path }) => ({ slug: path }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = profiles.find((x) => x.path === slug);
  const c = categories.find((x) => (p ? x.id === p.category : x.path === slug));
  if (!c) notFound();
  const title = p
    ? p.name + " | " + c.name
    : c.name + " suppliers and buying guide";
  const description = p
    ? p.summary
    : c.compare + " Explore three suppliers and prepare a sourcing brief.";
  const url = "/suppliers/" + slug;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url },
    twitter: { card: "summary", title, description },
  };
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (!generateStaticParams().some((x) => x.slug === slug)) notFound();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Catalog path={slug} />
    </div>
  );
}
