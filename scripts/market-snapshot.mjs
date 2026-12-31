import { indicators, parse, endpoint } from "../src/markets/data.ts";
import { execFileSync } from "node:child_process";
import { writeFileSync, renameSync } from "node:fs";
const series = indicators.map(({ id }) =>
  parse(
    id,
    JSON.parse(
      execFileSync("curl", ["-fsS", "--max-time", "20", endpoint(id)], {
        encoding: "utf8",
      }),
    ),
  ),
);
const path = "src/markets/snapshot.json";
writeFileSync(path + ".tmp", JSON.stringify(series, null, 2) + "\n");
renameSync(path + ".tmp", path);
console.log(series.map((s) => [s.id, s.points[12].month, s.points[12].value]));
