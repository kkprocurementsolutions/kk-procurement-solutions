import { handleReportPaymentWebhook } from "@/src/procurement/report-payment-webhook";

export async function POST(request: Request) {
  return handleReportPaymentWebhook(request, false);
}
