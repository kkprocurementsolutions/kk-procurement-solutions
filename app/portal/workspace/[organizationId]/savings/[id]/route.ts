import { owner, intakeTable } from "@/app/portal/savings/access";
import { approved, order } from "@/app/portal/savings/orders";
import { assessmentCopy } from "@/src/procurement/manual-assessment";
import { notFound } from "next/navigation";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ organizationId: string; id: string }> },
) {
  const { organizationId: org, id } = await params;
  const { user, client } = await owner(org);
  if (!(await approved(org, id, user.id))) notFound();
  const current = await order(id);
  if (!("report" in current) || !current.report || !current.date) notFound();
  const { data, error } = await client
    .from(intakeTable())
    .select("brief,feedback")
    .eq("id", id)
    .eq("organization_id", org)
    .single();
  if (error || !data) notFound();
  const pdf=await assessmentCopy(data.brief,data.feedback,current.report,current.date,intakeTable()==="savings_assessments");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="savings-assessment.pdf"',
    },
  });
}
