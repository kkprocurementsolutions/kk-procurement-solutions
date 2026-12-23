import { redirect } from "next/navigation";
import { manualPreview } from "@/src/procurement/manual-preview";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { portalServerDatabase } from "@/src/procurement/portal-database";

export default async function Review({params}: {params: Promise<{orderId:string,revision:string}>}) {
  const {orderId, revision} = await params;
  const {hash} = await manualPreview(orderId, revision);
  async function approve(form: FormData) {
    "use server";
    const actor = await requireFulfillmentStaff(true);
    if (form.get("checked") !== "yes" || (await manualPreview(orderId, revision)).hash !== hash) redirect("/portal/staff?result=failed");
    const result = await portalServerDatabase()?.rpc("approve_manual_pdf", {
      target: orderId, expected: revision, expected_hash: hash, actor: actor.id,
    });
    redirect("/portal/staff?result=" + (result?.data === true ? "published" : "changed"));
  }
  const url = "/portal/staff/preview/" + orderId + "/" + revision + "/file";
  return <main className="mx-auto max-w-5xl p-6 space-y-4">
    <h1 className="text-2xl font-semibold">Review the customer PDF</h1>
    <p className="break-all">Order {orderId} · SHA-256 {hash}</p>
    <a className="underline" href={url} target="_blank" rel="noreferrer">Open PDF in a new tab</a>
    <iframe title="Private report preview" className="w-full h-[65vh]" src={url} />
    <form action={approve} className="grid gap-4">
      <label><input type="checkbox" required name="checked" value="yes"/> I verified the scope, sources, supplier preferences and every page of this file.</label>
      <button className="bg-sky-300 text-slate-950 rounded p-3">Release this PDF to the customer</button>
    </form>
    <a href="/portal/staff" className="underline">Return without releasing</a>
  </main>;
}
