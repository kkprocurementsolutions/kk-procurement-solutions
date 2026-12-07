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
