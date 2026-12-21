export function portalConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (process.env.KK_PROCUREMENT_PORTAL_ENABLED !== "true" || !url || !key) return null;
  return { url, key };
}

export function submissionEnabled() {
  return process.env.KK_PROCUREMENT_SUBMISSION_ENABLED === "true";
}

export function attachmentsEnabled() {
  return process.env.KK_PROCUREMENT_ATTACHMENTS_ENABLED === "true";
}

export function researchDraftsEnabled() {
  return process.env.KK_PROCUREMENT_RESEARCH_DRAFTS_ENABLED === "true";
}

export function sourcingWorkflowsEnabled() {
  return researchDraftsEnabled() && process.env.KK_PROCUREMENT_SOURCING_WORKFLOWS_ENABLED === "true";
}

export function supplierLibraryEnabled() {
  return sourcingWorkflowsEnabled() && process.env.KK_PROCUREMENT_SUPPLIER_LIBRARY_ENABLED === "true";
}

export function savingsSandbox() {
  const url = portalConfig()?.url ?? "";
  const isolated = url === "https://wkwgaboghnoguwxjihxo.supabase.co" ||
    /^http:\/\/(127\.0\.0\.1|localhost):[0-9]+\/?$/.test(url);
  return process.env.KK_SAVINGS_SANDBOX === "true" &&
    process.env.VERCEL_ENV !== "production" && isolated;
}
