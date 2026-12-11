import "server-only";

import type { SupplierLead } from "./sourcing-workflow";

export function supplierSearchConfigured() {
  return Boolean(process.env.KK_TAVILY_API_KEY?.trim());
}

export async function searchSupplierWeb(query: string): Promise<SupplierLead[]> {
  const key = process.env.KK_TAVILY_API_KEY?.trim();
  if (!key) throw new Error("Search provider is unavailable");

  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      query,
      search_depth: "basic",
      max_results: 10,
      auto_parameters: false,
      include_answer: false,
      include_raw_content: false,
    }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Supplier search failed");

  const result: { results?: unknown } | null = await response.json();
  if (!Array.isArray(result?.results)) throw new Error("Invalid search results");
  return result.results.slice(0, 10).flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const { title, url } = entry as { title?: unknown; url?: unknown };
    if (typeof title !== "string" || typeof url !== "string") return [];
    return [{ name: title, url, observation: "Search result. Verify the source and supplier capabilities before using it in the report.", origin: "search" }];
  });
}
