import { notFound } from "next/navigation";
import { Panel } from "@/src/markets/Panel";
import { indicators } from "@/src/markets/data";
import { readings } from "@/src/markets/server";
import "@/src/markets/market.css";
// Share one daily data cache across all six pages without an additional HTML cache.
export const revalidate = 0;
export const dynamicParams = false;
export function generateStaticParams() {
  return indicators.map(({ slug }) => ({ slug }));
}
type Props = { params: Promise<{ slug: string }> };
async function get({ params }: Props) {
  const { slug } = await params;
  return indicators.find((x) => x.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const i = await get(props);
  return {
    title: i.name + " price trends and purchasing outlook",
    description:
      i.label +
      " US producer price index, historical movements, and a calculator for estimating purchasing cost changes.",
    alternates: { canonical: "/market-intelligence/" + i.slug },
  };
}
export default async function Page(props: Props) {
  const i = await get(props);
  return (
    <Panel
      slug={i.slug}
      series={await readings()}
      asOf={new Date().toISOString().slice(0, 10)}
    />
  );
}
