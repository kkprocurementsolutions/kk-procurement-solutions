export const milestones = [
  "Email sent",
  "Responded",
  "Awaiting customer information",
  "Qualified opportunity",
  "Converted",
];
export const research = "Contact research needed";
export const pending = "Pending approval";
export const approved = "Approved";
export function host(name: string) {
  return name
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/\.$/, "");
}
export function matchesCompany(source: string, email: string) {
  if (!URL.canParse(source)) return false;
  const url = new URL(source);
  const domain = host(url.hostname);
  return (
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    domain.includes(".") &&
    (!email ||
      (email.length <= 200 &&
        /^[^@\s,;]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) &&
        email.split("@")[1] === domain))
  );
}
type Row = {
  profile: { email?: string };
  stage: string;
  task: string;
  campaign_review: {
    milestone?: string;
    contactEmail?: string;
    stop?: string;
    items?: Record<string, { state: string }>;
  };
};
export function milestone(r: Row) {
  return (
    r.campaign_review.milestone ??
    ((r.task || "").startsWith("Interested · Await")
      ? "Awaiting customer information"
      : (r.task || "").startsWith("Opening sent ·")
        ? "Email sent"
        : r.stage === "Qualified"
          ? "Qualified opportunity"
          : "")
  );
}
export function statuses(r: Row) {
  if (r.stage === "Do not contact" || r.stage === "Deferred") return [r.stage];
  if (r.campaign_review.stop)
    return [r.campaign_review.stop === "Reply" ? "Responded" : "Stopped"];
  const progress = milestone(r);
  if (progress) return [progress];
  const result: string[] = [];
  if (!(r.profile.email || r.campaign_review.contactEmail))
    result.push(research);
  const state = r.campaign_review.items?.[0]?.state;
  result.push(
    state === "Approved"
      ? approved
      : state === "Needs edits"
        ? "Needs edits"
        : pending,
  );
  return result;
}
