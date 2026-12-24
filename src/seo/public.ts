export const assessment = "/procurement-savings-assessment";
export const publishedPost = `_type == "post" && defined(slug.current) &&
  defined(publishedAt) && dateTime(publishedAt) <= dateTime(now()) &&
  !(_id in path("drafts.**")) && !(_id in path("versions.**"))`;
export function eligible(table: string | null) {
  return table === "savings_live_assessments";
}
export function assessmentMetadata(index: boolean) {
  const title = "Procurement Savings Assessment | $299";
  const description =
    "Review 6–12 months of purchasing data for price differences and supplier dependency. Get a staff-reviewed report and a 90-day plan. Savings are not guaranteed.";
  return {
    title,
    description,
    robots: { index, follow: index },
    alternates: { canonical: assessment },
    openGraph: {
      type: "website" as const,
      siteName: "KK Procurement Solutions",
      title,
      description,
      url: assessment,
    },
  };
}
export function articlePaths(slugs: string[]) {
  return [
    ...new Set(
      slugs.filter(
        (s) => typeof s === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s),
      ),
    ),
  ]
    .sort()
    .map((s) => "/blog/" + s);
}
