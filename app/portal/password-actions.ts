"use server";
import {reviewPath} from "@/src/procurement/staff-review";

import { redirect } from "next/navigation";
import {
  portalClient,
  requirePortalUser,
} from "@/src/procurement/portal-session";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { normalizeUsername } from "@/src/procurement/login";

export async function passwordLogin(_: string, form: FormData) {
  const identifier = String(form.get("identifier") ?? "")
    .trim()
    .toLowerCase();
  const password = String(form.get("password") ?? "");
  const failed =
    "Unable to sign in. Check your details, try again in five minutes, or use an email code.";
  if (
    !password ||
    password.length > 1024 ||
    identifier.length > 254 ||
    (!identifier.includes("@") && !normalizeUsername(identifier))
  )
    return failed;
  const client = await portalClient(true);
  const db = portalServerDatabase();
  if (!client || !db) return failed;
  const { data: email, error } = await db.rpc("portal_password_email", {
    identifier,
  });
  if (error || !email) return failed;
  const result = await client.auth.signInWithPassword({ email, password });
  if (
    result.error ||
    !result.data.user?.email_confirmed_at ||
    result.data.user.is_anonymous
  )
    return failed;
  redirect(reviewPath(form.get("review")) ?? "/portal/workspace");
}

export async function claimUsername(_: string, form: FormData) {
  const { user } = await requirePortalUser(true);
  const username = normalizeUsername(String(form.get("username") ?? ""));
  if (!username || form.get("confirm") !== "on")
    return "Enter a valid username and confirm your choice.";
  const db = portalServerDatabase();
  if (!db) return "Username setup is unavailable.";
  const { error } = await db
    .from("portal_usernames")
    .insert({ user_id: user.id, username });
  if (error)
    return error.code === "23505"
      ? "That username is unavailable or your account already has a username."
      : "Unable to save your username. Try again later.";
  redirect("/portal/account?saved=username");
}
