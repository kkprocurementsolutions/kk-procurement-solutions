import "server-only";

import { notFound } from "next/navigation";
import { requirePortalUser } from "./portal-session";

export function isFulfillmentStaff(userId: string) {
  return (process.env.KK_PROCUREMENT_STAFF_USER_IDS ?? "")
    .split(",")
    .some((id) => id.trim().toLowerCase() === userId);
}

export async function requireFulfillmentStaff(writable = false) {
  const { user } = await requirePortalUser(writable);
  if (!isFulfillmentStaff(user.id)) notFound();
  return user;
}
