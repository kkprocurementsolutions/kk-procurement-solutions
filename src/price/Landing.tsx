export function Landing({ preview = false }: { preview?: boolean }) {
  return (
    <main className="price149">
      <div>
        <small>KK PROCUREMENT SOLUTIONS &nbsp; / &nbsp; SANDBOX</small>
        <h1>How much of that price increase can your supplier explain?</h1>
        <p>
          Bring us one supplier notice and the price you pay today. We’ll
          compare the request with cost drivers, flag missing evidence, and
          draft a response you can use in negotiations.
        </p>
        <h2>Supplier Price Increase Analyzer</h2>
        <p>
          <b>$149 one time</b> · One item, one supplier, one staff-reviewed PDF.
        </p>
        <a className="go" href={preview ? "#intake" : "/portal/price-increase"}>
          Review my increase →
        </a>
        <p>
          We check the scope before checkout. Sign in and select Price Increase
          Analyzer in your workspace. Sandbox only. No live purchases.
        </p>
        <section>
          <small>FURNITURE HARDWARE &nbsp; / &nbsp; ILLUSTRATIVE EXAMPLE</small>
          <div className="pair">
            <div>
              <strong>12%</strong>Requested
            </div>
            <div>
              <strong>4.2%</strong>Cost model
            </div>
          </div>
          <h2>$66,300 to investigate</h2>
          <p>
            On $850,000 of annual spend, the requested increase adds $102,000.
            The example cost model explains $35,700. Ask for support for the
            remaining $66,300 before agreeing.
          </p>
          <details>
            <summary>See the calculation</summary>
            <p>
              Material accounts for 50% of the original price and rises 6%.
              Labor accounts for 20% and rises 4%. Freight accounts for 10% and
              rises 4%. The remaining 20% stays flat. Together these changes add
              4.2% to the unit price.
            </p>
          </details>
        </section>
        <h2>What you’ll receive</h2>
        <ol>
          <li>Current and proposed annual spend at the same volume.</li>
          <li>
            Cost breakdown with dated market references where relevant,
            assumptions, and evidence gaps.
          </li>
          <li>
            A counteroffer scenario and a draft supplier reply for your
            approval.
          </li>
        </ol>
        <p>
          Results depend on the available evidence. Savings aren’t guaranteed.
          Supplier contact and negotiations require a separate agreement.
        </p>
        <a className="go" href={preview ? "#intake" : "/portal/price-increase"}>
          Start a sandbox request →
        </a>
      </div>
    </main>
  );
}
