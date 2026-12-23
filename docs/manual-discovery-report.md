# Manual Supplier Discovery delivery

Enable the exact PDF path with KK_MANUAL_PDF_ENABLED only after applying the manual PDF and paid report specs migrations. Keep automated drafting and workflow flags off. Use staff access for a paid, in-progress order.

## Before requesting payment

If approval flags a missing, confidential or overlong field, ask the buyer to confirm a concise description. Add only the requested lines to the agreed scope. Each value must fit 200 characters and accurately preserve must-haves, units and quantities. Example for two missing fields

    Report Materials = Natural kraft E-flute corrugated board
    Report Order quantities = 2,500 boxes per design

The other available labels are Report Product, Report Specification, Report Annual volume and Report Destination. Use the same equals sign format. Usable original fields take precedence. Do not put excluded names, pricing or internal notes into the scope. If an existing unpaid order fails this check, reconcile any existing Stripe session before agreeing a replacement brief. Never charge twice.

## Prepare and release

1. Compare the intake email with the agreed scope, quantities, delivery location, clarification and private preferences. Resolve inconsistencies before accepting payment. Never include confidential targets in report copy.
2. Prepare UTF-8 JSON using the packet section of tests/fixtures/Packaging.json or Golf-caps.json as a structural example. Add orderId from the fulfillment card at the same level as format, sources and copy. Omit the fixture brief. Never publish sample evidence for a customer.
3. Replace every source with current, manually checked evidence. Use unique IDs and HTTPS source pages, ISO calendar dates and literal excerpts for scorecard quotes. Leave unsupported quote fields empty. Check the identity, trading names and sites against the private list. Preserve the matching supplier in benchmark mode. Confirm current commercial details, contact routes and plant claims independently. The portal checks format and matching text. It cannot verify the truth of a claim.
4. Write fresh copy for the named IDs and the actual scope. See copyFields in src/procurement/report-copy.ts for limits and keys. The renderer requires one to three shortlisted suppliers plus at least one alternative. Escalate insufficient evidence, oversized fields or unsupported characters. Never invent an alternative or remove a customer constraint to pass validation.
5. Paste the packet into the paid order. Acknowledge the preferences check, then preview. Review all eight pages including dated sources, fit versus risk, dimensions, commercial ranges, page breaks, directory links, exclusions, RFQ and optional support invitation. Check every number against the brief. If anything is wrong, return without releasing and replace the preview.
6. Approve the reviewed revision only. Record the order, revision and SHA-256 with the reviewed evidence in approved private storage. The portal freezes the PDF for the workspace owner. Confirm delivery in the queue. A completed full refund withdraws portal access. Copies already saved by buyers remain on their devices.

The import is manual. Portal approval alone does not archive the evidence packet or perform external research. Never send the RFQ on the customer's behalf without separate authorization.
