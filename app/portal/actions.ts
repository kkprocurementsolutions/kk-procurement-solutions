"use server";
import { track } from "@/src/growth/server";
import {reviewPath} from "@/src/procurement/staff-review";

import { passwordIssue } from "@/src/procurement/login";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { notifyIntake } from "@/src/procurement/intake-mailer";
import { isUuid, readIntake } from "@/src/procurement/intake";
import { submissionEnabled } from "@/src/procurement/portal-config";
import { portalClient, requirePortalUser } from "@/src/procurement/portal-session";

type AuthState = { email?: string; error?: string };

export async function sendCode(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const create = form.get("mode") === "signup";
  if (process.env.KK_HOSTED_SANDBOX === "true" &&
      !/^contact\+kkphase(?:19(?:staff|buyer|refund)?|20buyer)@kk-procurement-solutions\.com$/i.test(email)) {
    return { error: "Use the designated sandbox mailbox." };
  }
  const client = await portalClient(true);
  if (!client) return { error: "The portal is unavailable." };
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Enter a valid email address." };
  }

  const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: create } });
  if (error?.status === 429) return { error: "Too many attempts. Wait before requesting another code." };
  if (error && (!error.status || error.status >= 500)) {
    return { error: "Email sign-in is unavailable. Try again later." };
  }
  return { email };
}

export async function verifyCode(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const token = String(form.get("code") ?? "").trim();
  const client = await portalClient(true);
  if (!client) return { error: "The portal is unavailable." };
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6,10}$/.test(token)) {
    return { error: "Enter the code from your email." };
  }

  const setup = form.get("setup") === "password";
  const password = String(form.get("password") ?? "");
  if (setup) {
    const issue = passwordIssue(password, String(form.get("confirm") ?? ""));
    if (issue) return {error:issue};
    const {data:{user}} = await client.auth.getUser();
    if (user && user.email?.toLowerCase() !== email.toLowerCase()) return {error:"Use the email of the signed-in account."};
  }
  const { data, error } = await client.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { error: "The code is invalid or expired. Try again or request a new code." };
  if (setup) {
    if (!data.session || !data.user?.email_confirmed_at || data.user.email?.toLowerCase() !== email.toLowerCase()) {
      return {error:"Email verification failed. Request a new code."};
    }
    const result = await client.auth.updateUser({password});
    if (result.error) redirect("/portal/account?saved=failed");
    if (form.get("register") === "yes" && Date.now()-Date.parse(data.user.created_at)<3600000)
      track("Registration",data.user.id);
    redirect("/portal/account?saved=password");
  }
  redirect(reviewPath(form.get("review")) ?? "/portal/workspace");
}

export async function signOut() {
  const { client } = await requirePortalUser(true);
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) redirect("/portal/workspace?signout=failed");
  redirect("/portal");
}

type ActionState = { error?: string };

export async function createOrganization(_: ActionState, form: FormData): Promise<ActionState> {
  const { client, user } = await requirePortalUser(true);
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 120) return { error: "Enter a company name between 2 and 120 characters." };

  const { data, error } = await client
    .from("organizations")
    .insert({ name, owner_id: user.id })
    .select("id")
    .single();

  if (error?.code === "23505") redirect("/portal/workspace");
  if (error) return { error: "The workspace could not be created. Try again." };
  redirect(`/portal/workspace/${data.id}`);
}

export async function saveDraft(
  organizationId: string,
  draftId: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { client, user } = await requirePortalUser(true);
  if (!isUuid(organizationId) || (draftId && !isUuid(draftId))) {
    return { error: "This draft is unavailable." };
  }
  const details = readIntake(form);
  if (!details) return { error: "Review the request fields and their length limits." };

  const query = client.from("procurement_requests");
  const operation = draftId
    ? query.update({ details }).eq("organization_id", organizationId).eq("id", draftId).eq("status", "draft")
    : query.insert({ organization_id: organizationId, created_by: user.id, details });
  const { data, error } = await operation.select("id").maybeSingle();
  if (error || !data) return { error: "The draft could not be saved. Check your workspace access and try again." };

  redirect(`/portal/workspace/${organizationId}/draft/${data.id}?saved=1`);
}

export async function submitSourcingRequest(
  organizationId: string,
  draftId: string,
  reviewedAt: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  if (!submissionEnabled()) return { error: "Submission is unavailable." };
  if (!isUuid(organizationId) || !isUuid(draftId) || !Number.isFinite(Date.parse(reviewedAt))) {
    return { error: "This request is unavailable." };
  }
  if (form.get("authorizedToShare") !== "on") {
    return { error: "Confirm that your business is authorized to share these details." };
  }

  const { client } = await requirePortalUser(true);
  const { data, error } = await client.rpc("submit_sourcing_request", {
    target_organization: organizationId,
    target_request: draftId,
    reviewed_at: reviewedAt,
    authorized_to_share: true,
  });

  if (error?.code === "40001") return { error: "This draft changed after review. Refresh the page and review it again." };
  if (error?.code === "22023") return { error: "Complete the required fields in your draft before submitting." };
  if (error || !data) return { error: "The request could not be submitted. Check your workspace access and try again." };
  track("Sourcing brief", data);
  after(() => notifyIntake(data));
  redirect(`/portal/workspace/${organizationId}/draft/${draftId}/review`);
}
