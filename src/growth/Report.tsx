import { clicks, channels, paid } from "./model";
type Count = { source: string; action: string; total: number };
export function Report({ rows }: { rows: Count[] }) {
  const count = (event: string, channel?: string) =>
    rows.reduce(
      (n, r) =>
        n +
        (event === r.action && (!channel || r.source === channel)
          ? Number(r.total)
          : 0),
      0,
    );
  const revenue = (c?: string) =>
    Object.entries(paid).reduce(
      (sum, [key, price]) => sum + count(key, c) * price,
      0,
    );
  return (
    <section>
      <h2 className="text-xl font-bold">
        Last 30 days · ${revenue().toLocaleString("en-US")} gross report sales
      </h2>
      <p>
        First recorded channel for each brief. Before refunds. Clicks measure
        intent, not completed downloads. Counts are events, not unique visitors.
      </p>
      <div style={{ overflowX: "auto", margin: "20px 0" }}>
        <table
          style={{ width: "100%", textAlign: "right", whiteSpace: "nowrap" }}
        >
          <thead>
            <tr>
              <th style={{ textAlign: "left" }}>Activity</th>
              {channels.map((c) => (
                <th key={c} style={{ padding: 8 }}>
                  {c}
                </th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {[
              ...clicks,
              "Review request",
              "Contact inquiry",
              "Registration",
              "Sourcing brief",
              "Savings brief",
              "Sourcing paid",
              "Savings paid",
              "Subscription confirmed",
              "Gross USD",
            ].map((e) => (
              <tr key={e} style={{ borderTop: "1px solid #345" }}>
                <th style={{ textAlign: "left", padding: 5 }}>{e}</th>
                {[...channels, undefined].map((c) => (
                  <td key={c || "all"}>
                    {e === "Gross USD" ? "$" + revenue(c) : count(e, c)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
