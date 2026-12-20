import { type Brief } from "@/src/procurement/savings";
export function Summary({ brief: b }: { brief: Brief }) {
  return (
    <div className="my-4 space-y-3 break-words">
      <p>
        {b.start} through {b.end} · {b.lines} rows · {b.suppliers} supplier
        codes · {b.categories} categories
      </p>
      <p className="text-lg font-semibold text-teal-300">
        {(b.cents / 100).toLocaleString("en-US", {
          style: "currency",
          currency: "USD",
        })}{" "}
        in submitted purchases
      </p>
      <p>Goal — {b.goal}</p>
      {b.constraints && <p>Constraints — {b.constraints}</p>}
      <details>
        <summary className="cursor-pointer text-sky-300">
          View purchase rows
        </summary>
        <pre className="max-h-72 overflow-auto py-4 text-sm">{b.csv}</pre>
      </details>
    </div>
  );
}
