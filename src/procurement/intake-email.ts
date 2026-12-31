import { intakeFields, isUuid } from "./intake.ts";

type Brief = {
  request_id: string;
  workspace: string;
  details: Record<string, string>;
};

export function retryCutoff(now = Date.now()) {
  return now - 23 * 3600000;
}

export function emailEnabled(env: NodeJS.ProcessEnv) {
  return (
    env.VERCEL_ENV === "production" &&
    (env.KK_INTAKE_EMAIL_ENABLED === "true" ||
      (env.KK_INTAKE_EMAIL_ENABLED === undefined &&
       env.VERCEL_PROJECT_ID === "prj_gHOMgz1YbaYflrSngYV2ScKMpLwl")) &&
    env.NEXT_PUBLIC_SUPABASE_URL === "https://wugnlrrdohzuvcacrmhf.supabase.co"
  );
}

export function hostedSandbox(env: NodeJS.ProcessEnv) {
  return env.VERCEL_ENV === "preview" && env.VERCEL === "1" &&
    env.KK_HOSTED_SANDBOX === "true" &&
    env.NEXT_PUBLIC_SUPABASE_URL === "https://wkwgaboghnoguwxjihxo.supabase.co" &&
    /^kk-phase19-[a-z0-9-]+\.vercel\.app$/.test(env.VERCEL_URL ?? "") &&
    (env.KK_PROCUREMENT_CHECKOUT_ORIGIN === "https://" + env.VERCEL_URL ||
      (env.VERCEL_URL?.endsWith("-kkprocurementsolutions-projects.vercel.app") &&
       env.KK_PROCUREMENT_CHECKOUT_ORIGIN === "https://kk-phase19-review-81a639.vercel.app")) &&
    !env.KK_STRIPE_LIVE_SECRET_KEY && !env.RESEND_API_KEY &&
    env.KK_PROCUREMENT_LIVE_CHECKOUT_ENABLED !== "true";
}

export function sandboxMailEnabled(env: NodeJS.ProcessEnv) {
  return (
    ((env.NODE_ENV === "development" && !env.VERCEL && !env.VERCEL_ENV) || hostedSandbox(env)) &&
    env.KK_SANDBOX_INTAKE_EMAIL === "true" &&
    env.KK_INTAKE_EMAIL_ENABLED !== "true" &&
    env.NEXT_PUBLIC_SUPABASE_URL ===
      "https://wkwgaboghnoguwxjihxo.supabase.co" &&
    !!env.KK_SANDBOX_RESEND_KEY &&
    env.KK_SANDBOX_RESEND_KEY !== env.RESEND_API_KEY
  );
}

export function sandboxNotice(message: ReturnType<typeof intakeEmail>, env: NodeJS.ProcessEnv = process.env) {
  return {
    ...message,
    to: ["contact@kk-procurement-solutions.com"],
    subject: "[Sandbox] " + message.subject,
    text:
      "Sandbox rehearsal only. No customer action required.\n\n" +
      message.text.replace(
        "https://kk-procurement-solutions.com/portal/staff/",
        hostedSandbox(env) ? env.KK_PROCUREMENT_CHECKOUT_ORIGIN + "/portal/staff/" : "http://127.0.0.1:4197/portal/staff/",
      ),
  };
}

export function staffEnvelope(){return {
    from: "KK Procurement Website <inquiries@kk-procurement-solutions.com>",
    to: ["contact@kk-procurement-solutions.com"],
  };}

export function intakeEmail(project: string, brief: Brief) {
  if (!isUuid(project) || !isUuid(brief.request_id))
    throw Error("Invalid intake reference");
  const clean = (s: string) =>
    s.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]+/gu, " ").trim();
  const lines = intakeFields.flatMap(({ name, label, maxLength }) => {
    const value = brief.details[name];
    if (
      name === "target_pricing" ||
      name === "supplier_list" ||
      typeof value !== "string" ||
      !value.trim()
    )
      return [];
    return [label + ": " + clean(value.slice(0, maxLength))];
  });
  return {
    ...staffEnvelope(),
    subject:
      "New $199 Supplier Discovery request | " + brief.request_id.slice(0, 8),
    text: [
      "Scope review needed. This submission does not confirm payment.",
      "Request " + brief.request_id,
      "Review the original, confidential pricing and attachments in staff intake.",
      "https://kk-procurement-solutions.com/portal/staff/intake?request=" +
        project,
      "",
      "Customer-provided content follows. Verify details in the portal before acting.",
      "Workspace: " + clean(brief.workspace),
      ...lines,
    ].join("\n"),
  };
}

// Never let a mail failure change the customer's submission result.
export async function deliverIntake(
  project: string,
  io: {
    load: () => Promise<Brief | null>;
    send: (
      message: ReturnType<typeof intakeEmail>,
      key: string,
    ) => Promise<boolean>;
    mark: () => Promise<boolean>;
  },
) {
  try {
    const brief = await io.load();
    if (!brief) return "skipped";
    const message = intakeEmail(project, brief);
    for (let i = 0; i < 2; i++) {
      const ok = await io.send(message, "intake/" + project).catch(() => false);
      if (ok) return (await io.mark()) ? "accepted" : "pending";
    }
  } catch {
    /* No request data or provider errors in logs. */
  }
  return "pending";
}
