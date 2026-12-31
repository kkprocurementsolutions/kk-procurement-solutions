import { Panel } from "@/src/markets/Panel";
import { readings } from "@/src/markets/server";
import "@/src/markets/market.css";
// Share one daily data cache across all six pages without an additional HTML cache.
export const revalidate = 0;
export const metadata = {
  title: "Procurement market intelligence",
  description:
    "Track monthly US producer prices for steel, aluminum, copper, plastic resin, and corrugated packaging.",
  alternates: { canonical: "/market-intelligence" },
};
export default async function Page() {
  return (
    <Panel
      series={await readings()}
      asOf={new Date().toISOString().slice(0, 10)}
    />
  );
}
