export const reportPriceCents = 19900;
export const reportCurrency = "usd";
export const reportPriceLabel = new Intl.NumberFormat("en-US", {
  style: "currency", currency: reportCurrency, maximumFractionDigits: 0,
}).format(reportPriceCents / 100);
export const checkoutWindowMs = 20 * 60 * 60 * 1000;

export function checkoutExpired(deadline: number) {
  return !Number.isFinite(deadline) || Date.now() >= deadline;
}
