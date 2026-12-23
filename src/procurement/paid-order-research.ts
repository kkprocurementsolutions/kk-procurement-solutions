import {preferences,mentions,modes} from "./preferences";
import "server-only";

import type { portalServerDatabase } from "./portal-database";
import { createResearchDraft } from "./research-draft";

type Database = NonNullable<ReturnType<typeof portalServerDatabase>>;

export async function preparePaidOrderDraft(database: Database, orderId: string, expectedStatus: "queued" | "in_progress") {
  const { data: input, error: inputError } = await database.from("paid_order_research_inputs")
    .select("approved_scope, product_name, product_description, annual_volume, delivery_location, supplier_search, supplier_list")
    .eq("order_id", orderId)
    .maybeSingle();
  if (inputError) return { result: "failed" } as const;
  if (!input) return { result: "changed" } as const;
  const pref=preferences(input);
  if(!pref||pref.mode===modes[1]&&mentions(pref,input.approved_scope))return {result:"preference_hold"} as const;

  const draft = await createResearchDraft({
    preferences:pref,
    productName: input.product_name ?? "",
    productDescription: input.product_description ?? "",
    annualVolume: input.annual_volume ?? "",
    deliveryLocation: input.delivery_location ?? "",
  }, input.approved_scope, new Date().toISOString().slice(0, 10));
  if (!draft) return { result: "clarify" } as const;

  const { data, error } = await database.from("procurement_report_orders")
    .update({ fulfillment_status: "in_progress", research_draft: draft })
    .eq("id", orderId)
    .eq("fulfillment_status", expectedStatus)
    .not("paid_at", "is", null)
    .is("research_draft", null)
    .select("id")
    .maybeSingle();

  return { result: error ? "failed" : !data ? "changed" : "drafted" } as const;
}
