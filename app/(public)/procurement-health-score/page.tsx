import Score from "./Score";
import "./health.css";
export const metadata = {
  title: "Free Procurement Health Score",
  description:
    "Answer ten questions about purchasing and get a practical action plan. No email required.",
  alternates: { canonical: "/procurement-health-score" },
};
export default function Page() {
  return <Score />;
}
