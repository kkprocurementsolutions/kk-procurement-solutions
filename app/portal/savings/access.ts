import { savingsSandbox } from "@/src/procurement/portal-config";
import { portalServerDatabase } from "@/src/procurement/portal-database";
import { requirePortalUser } from "@/src/procurement/portal-session";
import { isUuid } from "@/src/procurement/intake";
import { notFound } from "next/navigation";
export function sandbox() {
  if (!savingsSandbox()) notFound();
  const db = portalServerDatabase();
  if (!db) throw Error("Sandbox database is unavailable.");
  return db;
}
export async function owner(org: string, write = false) {
  if (!savingsSandbox() || !isUuid(org)) notFound();
  const { client, user } = await requirePortalUser(write);
  const { data, error } = await client
    .from("organizations")
    .select("name")
    .eq("id", org)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error) throw Error("Unable to check workspace.");
  if (!data) notFound();
  return { client, user, name: data.name };
}
