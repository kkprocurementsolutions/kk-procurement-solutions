import { sampleReportCsv } from "@/src/procurement/sample-report";

export function GET() {
  return new Response(sampleReportCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="kk-supplier-discovery-sample.csv"',
      "X-Content-Type-Options": "nosniff",
    },
  });
}
