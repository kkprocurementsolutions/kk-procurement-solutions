export function portalConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (process.env.KK_PROCUREMENT_PORTAL_ENABLED !== "true" || !url || !key)
    return null;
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
  return (
    researchDraftsEnabled() &&
    process.env.KK_PROCUREMENT_SOURCING_WORKFLOWS_ENABLED === "true"
  );
}

export function supplierLibraryEnabled() {
  return (
    sourcingWorkflowsEnabled() &&
    process.env.KK_PROCUREMENT_SUPPLIER_LIBRARY_ENABLED === "true"
  );
}

export function savingsSandbox() {
  const url = portalConfig()?.url ?? "";
  const isolated =
    url === "https://wkwgaboghnoguwxjihxo.supabase.co" ||
    /^http:\/\/(127\.0\.0\.1|localhost):[0-9]+\/?$/.test(url);
  return (
    process.env.KK_SAVINGS_SANDBOX === "true" &&
    process.env.VERCEL_ENV !== "production" &&
    isolated
  );
}

// Use one canonical host for sign-in, checkout and return. Never trust a
// forwarded host or a customer-supplied redirect URL.
export function savingsTestOrigin() {
  if (!savingsSandbox()) return null;
  const origin = process.env.KK_SAVINGS_TEST_ORIGIN;
  if (!origin || URL.parse(origin)?.origin !== origin) return null;
  if (process.env.VERCEL_ENV === "preview") {
    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL !==
      "https://wkwgaboghnoguwxjihxo.supabase.co"
    )
      return null;
    const hosts = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL];
    return hosts.some(
      (host) =>
        host &&
        /^[a-z0-9-]+\.vercel\.app$/.test(host) &&
        origin === "https://" + host,
    )
      ? origin
      : null;
  }
  return /^http:\/\/(localhost|127\.0\.0\.1):[0-9]+$/.test(origin)
    ? origin
    : null;
}

// Intake only. Never use this switch to authorize a Stripe session.
export function savingsIntakeTable() {
  if (savingsSandbox()) return "savings_assessments";
  if (
    process.env.KK_SAVINGS_LIVE_INTAKE_ENABLED === "true" &&
    process.env.KK_SAVINGS_SANDBOX !== "true" &&
    process.env.VERCEL_ENV === "production" &&
    process.env.VERCEL_PROJECT_ID === "prj_gHOMgz1YbaYflrSngYV2ScKMpLwl" &&
    portalConfig()?.url === "https://wugnlrrdohzuvcacrmhf.supabase.co"
  )
    return "savings_live_assessments";
  return null;
}

export function savingsReview() {
  return (
    process.env.KK_SAVINGS_REVIEW_ENABLED === "true" &&
    process.env.VERCEL_ENV === "production" &&
    process.env.VERCEL_PROJECT_ID === "prj_gHOMgz1YbaYflrSngYV2ScKMpLwl"
  );
}

export function savingsCheckoutEnabled() {
  if (savingsSandbox()) return !!savingsTestOrigin();
  return (
    savingsIntakeTable() === "savings_live_assessments" &&
    process.env.KK_SAVINGS_LIVE_CHECKOUT_ENABLED === "true" &&
    process.env.KK_SAVINGS_LIVE_WEBHOOK_ENABLED === "true" &&
    !!process.env.KK_SAVINGS_STRIPE_LIVE_WEBHOOK_SECRET?.startsWith("whsec_") &&
    !!process.env.KK_SAVINGS_STRIPE_LIVE_KEY?.startsWith("rk_live_")
  );
}
