export const areas = [
  {
    name: "Strategic sourcing",
    offer: "Explore the $199 Sourcing Report",
    href: "/supplier-discovery",
    questions: [
      [
        "When do you compare your main suppliers with alternatives?",
        "Only after a problem",
        "Occasionally, before renewals",
        "On a schedule for key purchases",
        "Pick one recurring purchase and request two comparable quotes before its next renewal.",
      ],
      [
        "How do you describe what you need when requesting prices?",
        "Each supplier gets a separate explanation",
        "We share a basic description",
        "Everyone gets the same specifications, volumes, and delivery terms",
        "Write one brief with required materials, order sizes, and delivery location. Send the same version to each bidder.",
      ],
    ],
  },
  {
    name: "Cost management",
    offer: "Explore the $299 Savings Assessment",
    href: "/procurement-savings-assessment",
    questions: [
      [
        "What do you compare when choosing a quote?",
        "Unit price",
        "Price and freight",
        "All applicable costs, including duties, tooling, and payment terms",
        "Reprice your last order per usable unit with freight, duty, and allocated setup costs included.",
      ],
      [
        "How do you review supplier price increases?",
        "We usually accept them",
        "We negotiate case by case",
        "We check the underlying costs against independent data",
        "Ask for the material share and base date behind the latest increase. Compare that portion against a relevant market index.",
      ],
    ],
  },
  {
    name: "Supplier management",
    offer: "Discuss a supplier review",
    href: "/contact",
    questions: [
      [
        "How do you track quality and delivery?",
        "We rely on feedback",
        "We log issues as they happen",
        "We review defect and on-time delivery rates regularly",
        "Count late shipments and rejected units for your busiest supplier over the last 90 days. Agree on a target together.",
      ],
      [
        "How do you manage contracts and payment terms?",
        "We search emails when needed",
        "We keep agreements in one place",
        "We assign owners and review terms before notice deadlines",
        "Record the next five renewal dates, cancellation deadlines, and payment terms. Assign someone to review each contract before its deadline.",
      ],
    ],
  },
  {
    name: "Supply risk",
    offer: "Find backup suppliers with the $199 Sourcing Report",
    href: "/supplier-discovery",
    questions: [
      [
        "If a critical supplier stopped shipping, what backup would you have?",
        "No known alternative",
        "A possible replacement",
        "A qualified alternative or a tested continuity plan",
        "Identify the part most likely to stop production. Find a second source and confirm sample requirements before you need it.",
      ],
      [
        "How do you plan for changes in delivery times?",
        "We expedite after shortages",
        "We use standard reorder points",
        "We adjust stock using actual lead times and demand",
        "Compare promised and actual delivery dates on ten recent orders. Check whether your inventory would cover the longest delay.",
      ],
    ],
  },
  {
    name: "Procurement automation",
    offer: "Discuss a custom purchasing workflow",
    href: "/contact",
    questions: [
      [
        "How do you see spending across suppliers?",
        "We review individual invoices",
        "We combine spreadsheets manually",
        "We have repeatable reporting by supplier and category",
        "Export three months of invoices, combine duplicate supplier names, and total the spend by category.",
      ],
      [
        "How do purchase approvals work?",
        "Informal requests",
        "A documented manual process",
        "Rules route approvals and flag exceptions automatically",
        "Map the approval steps for one repeat order. Set a spending limit and define which exceptions require review.",
      ],
    ],
  },
];
export function assess(answers: unknown) {
  if (
    !Array.isArray(answers) ||
    answers.length !== areas.length * 2 ||
    !Array.from(answers).every((v) => Number.isInteger(v) && v >= 0 && v <= 2)
  )
    return null;
  const rows = areas
    .map((area, i) => {
      const [a, b] = answers.slice(i * 2, i * 2 + 2);
      return {
        ...area,
        score: (a + b) * 25,
        action: area.questions[a <= b ? 0 : 1][4],
      };
    })
    .sort((a, b) => a.score - b.score);
  return {
    score: rows.reduce((sum, r) => sum + r.score, 0) / rows.length,
    rows,
  };
}
