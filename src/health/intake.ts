import { assess } from "../health-score.ts";
export function intake(body: unknown) {
  if (!body || typeof body !== "object") return null;
  const { answers, company, email, consent, website } = body as Record<
    string,
    unknown
  >;
  const result = assess(answers);
  if (
    !result ||
    consent !== "on" ||
    website ||
    typeof company !== "string" ||
    !company.trim() ||
    company.length > 120 ||
    /[\p{Cc}]/u.test(company) ||
    typeof email !== "string" ||
    email.length > 200 ||
    !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email.trim())
  )
    return null;
  return {
    company: company.trim(),
    email: email.trim().toLowerCase(),
    answers,
    score: result.score,
    consent_version: "review-v1",
  };
}
