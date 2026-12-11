import "server-only";

import type { portalServerDatabase } from "./portal-database";

type Database = NonNullable<ReturnType<typeof portalServerDatabase>>;

export function findSupplierEvidence(database: Database, query: string, offset: number, limit: number) {
  const evidence = database.from("procurement_supplier_evidence")
    .select("supplier_name, country, capabilities, source_url, observation, reviewed_on");
  return (query ? evidence.textSearch("search_document", query, { config: "simple", type: "plain" }) : evidence)
    .order("reviewed_on", { ascending: false })
    .order("supplier_name")
    .order("source_url")
    .range(offset, offset + limit - 1);
}
