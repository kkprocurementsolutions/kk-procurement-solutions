"use server";

import { redirect } from "next/navigation";
import { isUuid, readIntake } from "@/src/procurement/intake";
import { portalClient, requirePortalUser } from "@/src/procurement/portal-session";

type AuthState = { email?: string; error?: string };

export async function sendCode(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const create = form.get("mode") === "signup";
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

  const { error } = await client.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { error: "The code is invalid or expired. Try again or request a new code." };
  redirect("/portal/workspace");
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
