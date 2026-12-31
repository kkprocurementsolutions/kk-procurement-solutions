import { Intelligence } from "./intelligence";
import type { Series } from "@/src/markets/data";
import suppliers from "@/src/seo/suppliers.json";
const guides: Record<string, [string, string, string]> = {
  corrugated: [
    "Will a cheaper box cost more to deliver?",
    "A $0.60 box with $300 freight costs $0.90 delivered at 1,000 units. A local $0.82 offer with delivery included saves $80 on that shipment.",
    "Ask for pallet counts, storage space, and a sample packed with the actual product. Compare damage rates before switching board grades.",
  ],
  metal: [
    "What does a finished bracket cost?",
    "A $4 blank that requires $2 in forming and $1.50 in coating costs $7.50 before freight. Compare it with a finished part quoted to the same drawing.",
    "Ask who performs outside finishing and who checks critical dimensions after coating. Specify which edges require deburring.",
  ],
  additive: [
    "Which printing process fits your part?",
    "A visual model and a snap-fit functional prototype need different tests. A smooth surface tells you little about how a clip will flex over repeated cycles.",
    "Request a sample in the intended build orientation. Compare dimensional accuracy, finishing, and cost per acceptable part across two builds.",
  ],
  molding: [
    "When does a more expensive mold pay off?",
    "An extra $6,000 in tooling that saves $0.30 per part breaks even at 20,000 good parts, assuming equal maintenance and yield.",
    "Get the tool life in writing. Ask about transfer rights and how long the supplier will store an inactive mold.",
  ],
  flex: [
    "Can several designs share one minimum?",
    "Five flavors at 200 pouches each meet a 1,000-unit order minimum only if the supplier allows a 200-unit design run and the films and sizes qualify.",
    "Check the seal window, print repeat, and winding direction on the actual line. A hand-filled pouch and automated rollstock are different purchases.",
  ],
};
const featured = [1, 4, 6, 8, 9, 11, 14, 17, 19, 21, 22, 25, 28, 29, 32];
export function Catalog({
  path,
  series = [],
}: {
  path: string;
  series?: Series[];
}) {
  const p = suppliers.profiles.find((x) => x.path === path);
  const c = suppliers.categories.find((x) =>
    p ? x.id === p.category : x.path === path,
  );
  if (!c) return null;
  const [question, example, check] = guides[c.id];
  const href = (s: string) => "/suppliers/" + s;
  const service = (s: string) => "https://kk-procurement-solutions.com/" + s;
  const report = service("supplier-discovery");
  const sample = service("samples/kk-sourcing-report-golf-caps.pdf");
  const actions = (
    <div className="offer">
      <a className="buy" href={report} target="_blank" rel="noreferrer">
        Get my $199 Sourcing Report →
      </a>
      <a href={sample} target="_blank" rel="noreferrer">
        View sample PDF ↗
      </a>
    </div>
  );
  return (
    <div className="kkcat">
      <div className="band">KK &nbsp; / &nbsp; PROCUREMENT SOLUTIONS</div>
      <div className="hero">
        <a href={p ? href(c.path) : report}>
          ← {p ? c.name : "Sourcing Report"}
        </a>
        <h1>{p ? p.name : c.name + " suppliers"}</h1>
        <p>{p ? p.summary : c.compare}</p>
        {p && (
          <p className="region">
            {p.kind} · {p.region}
          </p>
        )}
        {actions}
      </div>
      <div className="inside">
        {p ? (
          <>
            <small>{c.name} · Company overview</small>
            <h2>Would {p.name} fit your order?</h2>
            <p>{check}</p>
            <p>
              We can research {p.name} alongside alternatives for your
              specifications, volume, and delivery destination.
            </p>
            <p className="credit">
              <a href={p.source} target="_blank" rel="noreferrer">
                Company source ↗
              </a>{" "}
              · Checked {p.checked}. Location is indicative. Production site and
              suitability remain unverified.
            </p>
          </>
        ) : (
          <>
            <Intelligence category={c.id} series={series} />
            <h2>{question}</h2>
            <aside>
              <small>Illustrative example</small>
              <p>{example}</p>
            </aside>
            <p>{check}</p>
            <h2>Three suppliers to explore</h2>
            <p>
              These examples illustrate different options. Suitability depends
              on your project.
            </p>
            <div className="tiles">
              {suppliers.profiles
                .filter((x) => x.category === c.id && featured.includes(x.id))
                .map((x) => (
                  <a key={x.id} href={href(x.path)}>
                    <small>{x.region}</small>
                    <strong>{x.name} →</strong>
                    {x.summary}
                  </a>
                ))}
            </div>
          </>
        )}
        <footer>
          <small>One-time purchase · No subscription</small>
          <h2>Which suppliers can meet your requirements?</h2>
          <p>
            Send us your specifications. Our team will research alternatives and
            deliver a staff-reviewed PDF tailored to your order.
          </p>
          <ul>
            <li>
              A supplier shortlist with fit and risk notes for each candidate
            </li>
            <li>
              Available evidence on minimum orders and lead times, with unknowns
              flagged
            </li>
            <li>
              Dated sources, questions to verify, and recommended next steps
            </li>
          </ul>
          <p>
            <b>What to include in your brief</b>
          </p>
          <p>{c.brief}. Add your order size, destination, and target date.</p>
          {actions}
          <p className="terms">
            We review scope before payment. Allow 5–10 days after scope approval
            and payment. Outreach, quotes, samples, audits, and negotiations
            require a separate agreement.
          </p>
        </footer>
        <p>
          Need help running a bid or negotiating terms?{" "}
          <a href={service("contact")} target="_blank" rel="noreferrer">
            Discuss a custom project →
          </a>
        </p>
      </div>
    </div>
  );
}
