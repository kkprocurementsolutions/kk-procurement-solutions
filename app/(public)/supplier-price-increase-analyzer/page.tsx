import { Landing } from "@/src/price/Landing";
import { sandboxOrigin } from "@/src/price/model";
import "@/src/price/style.css";
import { notFound } from "next/navigation";
export const metadata = {
  title: "Supplier Price Increase Analyzer | $149",
  description:
    "Assess a supplier increase, model its annual impact and prepare a counteroffer.",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default function Page() {
  if (!sandboxOrigin(process.env)) notFound();
  return <Landing />;
}
