type RefundSnapshot = {
  manual_refund_status: string | null;
  manual_refund_cents: number;
  manual_refund_event_created: number | null;
  refund_status: string | null;
};

// Several event types can describe one refund in the same Stripe timestamp.
// A conflicting state still needs another provider read on retry.
export function refundAlreadyRecorded(
  row: RefundSnapshot | null, timestamp: number, status: string | null, cents: number,
) {
  if (!row) return false;
  if (row.refund_status || row.manual_refund_status === "succeeded") return true;
  const recorded = row.manual_refund_event_created;
  return recorded !== null && (recorded > timestamp ||
    (recorded === timestamp && row.manual_refund_status === status && row.manual_refund_cents === cents));
}
