import { isUuid } from "./intake.ts";

export function reviewPath(value: unknown) {
  if (typeof value !== "string") return null;
  const parts = value.split(".");
  const [queue, id] = parts;
  if (
    parts.length !== 2 ||
    !["intake", "savings"].includes(queue) ||
    !isUuid(id)
  )
    return null;
  return "/portal/staff/" + queue + "?request=" + id;
}
