import { owner } from "@/app/portal/savings/access";
import { approved, order } from "@/app/portal/savings/orders";
import { renderReportPdf } from "@/src/procurement/report-pdf";
import { notFound } from "next/navigation";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ organizationId: string; id: string }> },
) {
  const { organizationId: org, id } = await params;
  const { user } = await owner(org);
  if (!(await approved(org, id, user.id))) notFound();
  const current = await order(id);
  if (!("report" in current) || !current.report || !current.date) notFound();
  const pdf = await renderReportPdf(
    current.report,
    current.date,
    "Sandbox • Fictional assessment",
    true,
  );
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="savings-assessment.pdf"',
    },
  });
}
