"use server";

import { createHmac } from "node:crypto";
import { revalidatePath } from "next/cache";
import { quoteFields, type QuoteInput } from "@/src/procurement/cost-analysis";
import { prepareCostPublication, publishCostComparison, type CostSelection } from "@/src/procurement/cost-publication";
import { requireFulfillmentStaff } from "@/src/procurement/fulfillment-staff";
import { isUuid } from "@/src/procurement/intake";
import { portalServerDatabase } from "@/src/procurement/portal-database";

export type CostReview = {
  message?: string;
  comparison?: string;
  approval?: string;
  quantity?: string;
  selections?: CostSelection[];
};

export async function reviewCosts(orderId: string, _state: CostReview, form: FormData): Promise<CostReview> {
  const reviewer = await requireFulfillmentStaff(true);
  const database = portalServerDatabase();
  const key = process.env.KK_PROCUREMENT_SUPABASE_SECRET_KEY;
  if (!database || !key || !isUuid(orderId) || process.env.KK_PROCUREMENT_RFQ_ENABLED !== "true") {
    return { message: "Cost Analysis is unavailable." };
  }
  const read = (field: string) => String(form.get(field) ?? "").trim();
  const quantity = read("quantity");
  const selections = [0, 1].map((index) => ({
    rfqId: read(`rfq-${index}`),
    quote: Object.fromEntries(quoteFields.map(([name]) => [name, read(`${name}-${index}`)])) as QuoteInput,
  }));
  try {
    if (!selections.every(({ rfqId }) => isUuid(rfqId))) throw new Error("Select two recorded responses.");
    const prepared = await prepareCostPublication(database, orderId, quantity, selections);
    const approval = createHmac("sha256", key).update(`cost-review:${reviewer.id}:${prepared.revision}`).digest("hex");
    if (form.has("approval")) {
      if (read("approval") !== approval || read("confirmed") !== "on") {
        throw new Error("The comparison changed or approval is missing. Review the latest comparison before publishing.");
      }
      await publishCostComparison(database, prepared, reviewer.id);
      revalidatePath("/portal", "layout");
      return { message: "The updated PDF is available to the customer." };
    }
    return { comparison: prepared.comparison, approval, quantity, selections };
  } catch (error) {
    return { message: error instanceof Error ? error.message : "The comparison couldn’t be reviewed." };
  }
}
