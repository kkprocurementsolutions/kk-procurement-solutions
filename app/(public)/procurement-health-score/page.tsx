import { healthDatabase } from "@/src/health/database";
import Score from "./Score";
import "./health.css";
export const metadata = {
  title: "Free Procurement Health Score",
  description:
    "Answer ten questions about purchasing and get a practical action plan. No email required.",
  alternates: { canonical: "/procurement-health-score" },
};

export const dynamic = "force-dynamic";
async function available() {
  try {
    const db = healthDatabase();
    const check = await db
      ?.from("kk_health_requests")
      .select("id", { head: true })
      .limit(1)
      .abortSignal(AbortSignal.timeout(2500));
    return !!check && !check.error;
  } catch {
    return false;
  }
}
export default async function Page() { return <Score ready={await available()} />; }
