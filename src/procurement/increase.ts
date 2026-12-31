export const drivers = ["Material", "Labor", "Freight", "Other costs"];
export function analyze(
  price: number,
  units: number,
  request: number,
  weights: number[],
  changes: number[],
  opening: number,
) {
  if (
    weights.length !== 4 ||
    changes.length !== 4 ||
    ![price, units, request, opening, ...weights, ...changes].every(
      Number.isFinite,
    ) ||
    price <= 0 ||
    units <= 0 ||
    price * units > 1e12 ||
    request <= 0 ||
    request > 1000 ||
    opening < 0 ||
    opening > request ||
    weights.some((x) => x < 0) ||
    changes.some((x) => x < -100 || x > 1000)
  )
    return null;
  const weight = weights.reduce((a, b) => a + b);
  if (weight > 100 + 1e-8) return null;
  const annual = units * price;
  const contributions = weights.map((w, i) => (w * changes[i]) / 100);
  const modeled = contributions.reduce((a, b) => a + b);
  const gap = request - modeled;
  return {
    annual,
    contributions,
    modeled,
    unchanged: Math.max(0, 100 - weight),
    gap,
    difference: (annual * gap) / 100,
    added: (annual * request) / 100,
    proposed: price * (1 + request / 100),
    offer: price * (1 + opening / 100),
    avoidance: (annual * (request - opening)) / 100,
  };
}
