import { notFound } from "next/navigation";
import terms from "@/src/seo/glossary.json";
import { Guide } from "../guide";
import "../guide.css";
export const dynamicParams = false;
export function generateStaticParams() {
  return terms.map(({ slug }) => ({ slug }));
}
type Props = { params: Promise<{ slug: string }> };
async function entry({ params }: Props) {
  const { slug } = await params;
  return terms.find((x) => x.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const t = await entry(props);
  const title = t.name + " explained with an example";
  const description = t.definition;
  const url = "/glossary/" + t.slug;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url },
  };
}
export default async function Page(props: Props) {
  return <Guide slug={(await entry(props)).slug} />;
}
