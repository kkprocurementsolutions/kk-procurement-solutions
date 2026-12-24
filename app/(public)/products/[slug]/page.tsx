import { connection } from "next/server";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findStandaloneProduct, standaloneProducts, productImage, productPrice, release, site, support } from "@/src/store/catalog";
import { checkoutEnabled } from "@/src/store/server";
import { BuyProduct, ProductView } from "../product-ui";

type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() { return standaloneProducts.map(({ slug }) => ({ slug })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = findStandaloneProduct((await params).slug);
  if (!product) return {};
  const path = `/products/${product.slug}`;
  return {
    title: product.title,
    description: product.description,
    keywords: [...product.keywords],
    alternates: { canonical: path },
    openGraph: { title: product.title, description: product.description, url: path, images: [productImage(product.slug)] },
  };
}

export default async function ProductPage({ params }: Props) {
  await connection();
  const enabled = checkoutEnabled();
  const live = enabled && process.env.VERCEL_ENV === "production";
  const product = findStandaloneProduct((await params).slug);
  if (!product) notFound();
  const data = {
    "@context": "https://schema.org", "@type": "Product", name: product.name,
    description: product.description, sku: product.slug,
    brand: { "@type": "Brand", name: "KK Procurement Solutions" },
    image: [site + productImage(product.slug)],
    offers: { "@type": "Offer", price: (product.price / 100).toFixed(2), priceCurrency: "USD",
      url: `${site}/products/${product.slug}`, availability: live ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  };

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
    <ProductView slug={product.slug} />
    <section className="bg-slate-950 px-6 py-14 text-white sm:py-20">
      <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <p className="mt-6 text-sm font-semibold tracking-wide text-sky-300">{product.kicker}</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight sm:text-5xl">{product.name}</h1>
          <p className="mt-5 text-lg leading-8 text-slate-300">{product.description}</p>
          <div className="mt-6 flex flex-wrap items-baseline gap-3">
            <p className="text-3xl font-bold">{productPrice(product.price)} <span className="text-base font-normal text-slate-300">USD</span></p>
            <p className="text-sm text-slate-300">{live ? "One-time price" : "Planned one-time price"}</p>
          </div>
          {product.slug === "procurement-savings-tracker" && <p className="mt-4 text-sm leading-6 text-slate-200">
            Includes a blank workbook, a filled example, and a PDF guide. Use Microsoft 365 desktop Excel or Excel 2021 or newer on Windows or Mac. No macros required.
          </p>}
          {enabled ? (
            <BuyProduct slug={product.slug} price={productPrice(product.price)} enabled live={live} />
          ) : (
            <>
              <p className="mt-4 text-sm text-slate-300">Online purchasing is coming soon.</p>
              <Link href="/contact" className="mt-4 inline-block rounded-lg bg-sky-400 px-5 py-3 font-bold text-slate-950 hover:bg-sky-300">
                Ask about this workbook
              </Link>
            </>
          )}
        </div>
        <div className="grid gap-4">
          <figure className="overflow-hidden rounded-xl border border-slate-700 bg-white">
            <div className="relative aspect-[4/3]">
              <Image src={productImage(product.slug)} alt={`${product.name} dashboard with fictional example data`} fill sizes="(min-width: 1024px) 52vw, 100vw" className="object-contain p-3" />
            </div>
            <figcaption className="border-t border-slate-200 px-4 py-2 text-sm text-slate-600">{product.name} · fictional example</figcaption>
          </figure>
        </div>
      </div>
    </section>
    <section className="bg-slate-100 px-6 py-12 text-slate-950">
      <div className="mx-auto max-w-6xl">
        <h2 className="text-3xl font-bold">Workbook features</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {product.features.map(([title, detail]) => <div key={title} className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-bold">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{detail}</p>
          </div>)}
        </div>
        <h2 className="mt-10 text-2xl font-bold">Who it’s for</h2>
        <p className="mt-2 text-slate-700">{product.audience}</p>
        <h2 className="mt-10 text-2xl font-bold">Frequently asked questions</h2>
        <div className="mt-4 max-w-3xl divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {[
            [product.question, product.answer],
            ["What will I receive?", "Each product includes a clean workbook, an example workbook with fictional data, a PDF quick-start guide and the end-user license."],
            ["What are the Excel requirements?", `Use Microsoft 365 desktop Excel or Excel 2021 or later for Windows or Mac. Files use .xlsx and require no macros or connections. Workbook release ${release}, December 10, 2026.`],
            ["How do I get help?", `Email ${support} for download assistance or review the digital product license and refund policy.`],
          ].map(([question, answer]) => <details key={question} className="px-5 py-4">
            <summary className="cursor-pointer font-semibold">{question}</summary>
            <p className="mt-3 text-slate-700">{answer}</p>
          </details>)}
        </div>
        <div className="mt-8 flex flex-wrap gap-5 text-sm font-semibold text-blue-800">
          <Link href={product.link} className="underline">{product.linkText}</Link>
          <Link href="/products/policies" className="underline">License and refund policy</Link>
        </div>
      </div>
    </section>
  </>;
}
