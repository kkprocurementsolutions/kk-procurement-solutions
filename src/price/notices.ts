export function notices(id: string, published: boolean, refunded: number) {
  const order = id.slice(0, 8);
  const messages = [
    [
      "Payment confirmed",
      "Your $149 test payment is confirmed. Your payment was recorded.",
    ],
  ];
  if (published && refunded < 14900)
    messages.push([
      "Your private PDF is ready",
      "Sign in to the customer portal and select Download private PDF for this order.",
    ]);
  if (refunded > 0)
    messages.push(
      refunded === 14900
        ? [
            "Full refund confirmed",
            "The $149 test payment has been refunded. Further downloads are closed.",
          ]
        : [
            "Partial refund confirmed",
            `Your test refunds total $${(refunded / 100).toFixed(2)}. Your report access is unchanged.`,
          ],
    );
  return messages.map(([title, body]) => ({
    subject: `[Sandbox] ${title} · ${order}`,
    body: body + " No real funds moved.",
  }));
}
