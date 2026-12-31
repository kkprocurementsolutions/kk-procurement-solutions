import { access } from "../sales/access";
import { readings } from "@/src/markets/server";
import Analyzer from "./Analyzer";
import "./increase.css";
export const dynamic = "force-dynamic";
export default async function Review() {
  await access();
  return (
    <Analyzer
      series={await readings()}
      date={new Date().toISOString().slice(0, 10)}
    />
  );
}
