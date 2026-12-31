import { Guide } from "./guide";
import "./guide.css";
export const metadata = {
  title: "Procurement glossary for buyers",
  description:
    "Explore 25 purchasing terms with worked examples, common mistakes, and practical tools for buyers.",
  alternates: { canonical: "/glossary" },
};
export default function Index() {
  return <Guide />;
}
