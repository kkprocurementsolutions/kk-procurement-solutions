import { reportDeliveryEstimate } from "@/src/procurement/report-delivery";
import { reportPriceLabel } from "@/src/procurement/report-pricing";

export default function TermsOfServicePage() {
  return (
    <main className="min-h-screen bg-slate-950 text-white">
      {/* Hero */}
      <section className="px-6 py-24 md:px-12 lg:px-20">
        <div className="mx-auto max-w-5xl">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.25em] text-blue-400">
            Terms of Service
          </p>

          <h1 className="text-4xl font-bold tracking-tight md:text-6xl">
            Terms governing use of this website and services.
          </h1>

          <p className="mt-6 text-lg leading-8 text-slate-300">
            By accessing this website or engaging KK Procurement Solutions for
            consulting services, you agree to the following terms and
            conditions.
          </p>

        </div>
      </section>

      {/* Terms Content */}
      <section className="px-6 pb-24 md:px-12 lg:px-20">
        <div className="mx-auto max-w-5xl space-y-12 text-slate-300">
          <div className="space-y-4 leading-7">
            <h2 className="text-2xl font-bold text-white">Digital workbooks</h2>
            <p>Workbook purchases are separate from consulting services and supplier reports. The digital product license and refund policy accepted at checkout governs use, delivery and refunds for those files.</p>
          </div>
          <div className="space-y-4 leading-7">
            <h2 className="text-2xl font-bold text-white">Supplier Discovery Report</h2>
            <p>Submitting a brief is free. We review the requirements with you before payment. The one-time fee is {reportPriceLabel} USD per approved brief. We expect to deliver the report through your private portal {reportDeliveryEstimate}. Work begins once we confirm payment.</p>
            <p>We provide a staff-reviewed PDF with supplier leads, dated sources, fit and risk notes, evidence gaps and recommended next steps. Supplier outreach, quotations, samples, audits and negotiations require a separate agreement.</p>
            <p>A viable lead has evidence indicating that it appears to meet the agreed must-haves. We flag unknowns. You remain responsible for supplier verification and purchasing decisions.</p>
            <p>If we complete the agreed search and find zero viable leads, we refund the full fee to the original payment method. Incomplete requirements or a lack of matches in our internal library alone do not establish that outcome.</p>
            <p>Full refunds end portal downloads for that report. Partial refunds preserve access to delivered reports. For questions, email contact@kk-procurement-solutions.com with your request reference.</p>
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">
              Acceptance of Terms
            </h2>

            <p className="mt-4 leading-8">
              By using this website, submitting contact forms, or engaging KK
              Procurement Solutions for services, you acknowledge and agree to
              these Terms of Service.
            </p>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              Services Provided
            </h2>

            <p className="mt-4 leading-8">
              KK Procurement Solutions provides procurement consulting,
              strategic sourcing support, supplier cost reduction guidance,
              supplier diversification strategy, RFQ support, and related
              advisory services.
            </p>

            <p className="mt-4 leading-8">
              For custom engagements, deliverables, fees, timelines, and scope will be defined
              separately through individual client agreements or proposals.
            </p>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              No Guarantee of Specific Results
            </h2>

            <p className="mt-4 leading-8">
              While KK Procurement Solutions aims to provide high-value
              procurement guidance, savings opportunities, and strategic
              recommendations, business outcomes may vary based on market
              conditions, supplier performance, internal execution, and other
              factors beyond our direct control.
            </p>

            <p className="mt-4 leading-8">
              We do not guarantee specific financial savings, operational
              improvements, or supplier outcomes unless explicitly stated in a
              formal agreement.
            </p>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              Client Responsibilities
            </h2>

            <p className="mt-4 leading-8">
              Clients are responsible for providing accurate business,
              procurement, supplier, and financial information necessary for
              service execution.
            </p>

            <p className="mt-4 leading-8">
              KK Procurement Solutions is not liable for decisions made based on
              incomplete, inaccurate, or withheld client information.
            </p>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              Confidentiality
            </h2>

            <p className="mt-4 leading-8">
              We recognize that procurement, supplier, and commercial
              information is often sensitive. Reasonable confidentiality
              standards will be maintained; however, formal non-disclosure
              agreements may be recommended for specific projects.
            </p>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              Intellectual Property
            </h2>

            <p className="mt-4 leading-8">
              Any frameworks, templates, analysis tools, reports, or consulting
              materials developed by KK Procurement Solutions remain intellectual
              property unless otherwise agreed upon in writing.
            </p>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              Payment Terms
            </h2>

            <p className="mt-4 leading-8">
              For custom engagements, payment structures, fees, retainers, or project-based pricing will
              be outlined in individual proposals or service agreements.
            </p>

            <p className="mt-4 leading-8">
              Failure to meet agreed payment obligations may result in suspension
              or termination of services.
            </p>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              Limitation of Liability
            </h2>

            <p className="mt-4 leading-8">
              KK Procurement Solutions shall not be held liable for indirect,
              incidental, consequential, or business losses resulting from the
              use of our services, recommendations, or website content.
            </p>

            <p className="mt-4 leading-8">
              Clients remain responsible for final business decisions and
              implementation.
            </p>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              Third-Party Relationships
            </h2>

            <p className="mt-4 leading-8">
              Recommendations involving suppliers, service providers, or external
              resources are based on professional judgment but do not constitute
              warranties or guarantees of third-party performance.
            </p>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              Website Use
            </h2>

            <p className="mt-4 leading-8">
              Users may not misuse this website, attempt unauthorized access, or
              use website content for unlawful purposes.
            </p>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              Termination
            </h2>

            <p className="mt-4 leading-8">
              KK Procurement Solutions reserves the right to terminate services
              or website access if terms are violated.
            </p>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              Governing Law
            </h2>

            <p className="mt-4 leading-8">
              These terms shall be governed by applicable laws within the
              business’s operating jurisdiction.
            </p>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              Contact Information
            </h2>

            <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900 p-6">
              <p>KK Procurement Solutions</p>
              <p>Email: contact@kk-procurement-solutions.com</p>
              <p>Phone: (413) 207-5197</p>
            </div>
          </div>

          {/* Section */}
          <div>
            <h2 className="text-2xl font-bold text-white">
              Updates to Terms
            </h2>

            <p className="mt-4 leading-8">
              KK Procurement Solutions reserves the right to update these Terms
              of Service as needed to reflect legal, operational, or business
              changes.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
