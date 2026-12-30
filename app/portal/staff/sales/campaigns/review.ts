import "server-only";
import { gunzipSync } from "node:zlib";

type CampaignDraft = {
  id: string;
  company: string;
  path: string;
  route: string;
  topic: string;
  messages: { label: string; when: string; subject: string; body: string }[];
};

// Keep prospect names and unsent messages out of public source and client bundles.
const encoded = process.env.KK_STAFF_CAMPAIGNS_GZIP_BASE64;
const drafts: CampaignDraft[] = encoded
  ? JSON.parse(
      gunzipSync(Buffer.from(encoded, "base64"), {
        maxOutputLength: 1048576,
      }).toString("utf8"),
    )
  : [];
export const path = "/portal/staff/sales/campaigns";
export const stops = [
  "Reply",
  "Bounce",
  "Internal hold",
  "Existing conversation",
  "Opt-out",
  "Do not contact",
];
type Message = {
  body: string;
  subject: string;
  note: string;
  state: string;
  by: string;
  at: string;
};
export type Account = {
  id: string;
  revision: number;
  profile: {
    company: string;
    openingTopic?: string;
    email?: string;
    person: string;
    role: string;
    risk: string;
    buyer: string;
    authorized: boolean;
  };
  stage: string;
  owner: string;
  campaign_review: {
    draftOnly?: boolean;
    contactEmail?: string;
    milestone?: string;
    stop?: string;
    items?: Record<string, Message>;
  };
};
export function campaign(a: Account) {
  const opening = a.campaign_review?.items?.[0];
  const base: CampaignDraft | undefined =
    a.profile.openingTopic && opening
      ? {
          id: a.id,
          company: a.profile.company,
          path: "Supplier discovery",
          topic: a.profile.openingTopic,
          route: "Find buyer",
          messages: [
            {
              label: "First email",
              when: "Day 0",
              subject: opening.subject,
              body: opening.body,
            },
          ],
        }
      : drafts.find((d) => d.id === a.id && d.company === a.profile.company);
  if (
    !base ||
    a.profile.authorized !== false ||
    !a.campaign_review ||
    (Object.keys(a.campaign_review).length &&
      a.campaign_review.draftOnly !== true)
  )
    return null;
  const stop =
    a.stage === "Do not contact"
      ? a.stage
      : a.campaign_review.stop || (a.stage === "Deferred" ? "Deferred" : "");
  const messages = base.messages.map((m, i) => {
    const edit = a.campaign_review.items?.[i];
    return {
      ...m,
      body: edit?.body ?? m.body,
      subject: edit?.subject ?? m.subject,
      note: edit?.note ?? "",
      state: stop ? "Stopped" : edit?.state || "Pending",
      at: edit?.at || "",
      by: edit?.by || "",
    };
  });
  return {
    ...base,
    stop,
    messages,
    approved: messages.filter((m) => m.state === "Approved").length,
    edits: messages.some((m) => m.state === "Needs edits"),
  };
}
export function update(a: Account, f: FormData, uid: string) {
  const c = campaign(a);
  const get = (k: string) =>
    String(f.get(k) ?? "")
      .replaceAll("\r\n", "\n")
      .trim();
  const action = get("action"),
    index = get("index"),
    body = get("body"),
    subject = get("subject"),
    note = get("note");
  if (
    !uid ||
    !c ||
    c.stop ||
    get("id") !== a.id ||
    get("revision") !== String(a.revision) ||
    !/^[0-4]$/.test(index)
  )
    return null;
  const i = Number(index),
    old = c.messages[i];
  if (!old) return null;
  const audit = { updated_by: uid, revision: a.revision + 1 },
    stamp = { by: uid, at: new Date().toISOString() };
  if (action === "stop") {
    const stop = get("reason");
    if (!stops.includes(stop) || get("confirm") !== "on") return null;
    return {
      ...audit,
      ...(stops.slice(-2).includes(stop) ? { stage: "Do not contact" } : {}),
      campaign_review: {
        ...a.campaign_review,
        draftOnly: true,
        stop,
        stopped: stamp,
      },
    };
  }
  if (
    !["save", "approve", "revise"].includes(action) ||
    !body ||
    body.length > (i === 3 ? 200 : 2200) ||
    note.length > 1200 ||
    subject.length > 150 ||
    /[\r\n]/.test(subject) ||
    (i < 3 ? !subject : !!subject) ||
    [subject, body, note].some((x) => x.includes("\0"))
  )
    return null;
  const changed = old.body !== body || old.subject !== subject;
  if (action === "approve" && changed) return null;
  const state =
    action === "approve"
      ? "Approved"
      : action === "revise"
        ? "Needs edits"
        : changed
          ? "Pending"
          : old.state;
  const item = {
    body,
    subject,
    note,
    state,
    ...(action === "save" && !changed && old.state === "Approved"
      ? { at: old.at, by: old.by }
      : stamp),
  };
  return {
    ...audit,
    campaign_review: {
      ...a.campaign_review,
      draftOnly: true,
      items: { ...a.campaign_review.items, [index]: item },
    },
  };
}
