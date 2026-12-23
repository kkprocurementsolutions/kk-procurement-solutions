const firstDay = 3;
const lastDay = 5;
export const reportDeliveryEstimate = `${firstDay}–${lastDay} business days after scope approval`;

const easternDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York" });
const display = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

// Approval is day zero. Count calendar dates in Eastern time, even across DST.
export function reportWindow(approvedAt: string, asOf = new Date()) {
  const approval = new Date(approvedAt);
  if (!Number.isFinite(approval.getTime())) return null;
  const start = easternDate.format(approval);
  const cursor = new Date(start + "T00:00:00Z");
  let first = "";
  for (let count = 0; count < lastDay;) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if ([0, 6].includes(cursor.getUTCDay())) continue;
    count++;
    if (count === firstDay) first = display.format(cursor);
  }
  return {
    dates: `${first} – ${display.format(cursor)}`,
    overdue: easternDate.format(asOf) > cursor.toISOString().slice(0, 10),
  };
}
