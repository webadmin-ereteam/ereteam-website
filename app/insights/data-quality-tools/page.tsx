import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Download } from "lucide-react";
import JsonLd from "@/components/seo/JsonLd";
import { absoluteUrl, breadcrumbSchema, createPageMetadata, SITE_URL } from "@/lib/seo";
import { websiteRevision } from "@/lib/website/content-dates";
import { qualityGuide, sampleOrders } from "@/lib/website/data-quality-guide";
import { localizedPath, QUALITY_GUIDE, type SiteLocale } from "@/lib/website/locales";
import { obserian } from "@/lib/website/obserian";

export const dynamic = "force-static";
export const metadata = createPageMetadata({
  title: qualityGuide.en.title,
  description: qualityGuide.en.description,
  path: QUALITY_GUIDE,
});

const linkStyle = "text-sm font-semibold leading-6 underline underline-offset-4";
const subheading = "text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl";

export default function QualityGuide({ locale = "en" }: { locale?: SiteLocale }) {
  const c = qualityGuide[locale];
  const tr = locale === "tr";
  const path = localizedPath(QUALITY_GUIDE, locale);
  const discovery = tr ? "Keşfet" : "Discover";
  const modified = websiteRevision(path);
  const source = obserian[locale].url;
  return <article lang={locale}>
    <JsonLd locale={locale} data={[{
      "@context": "https://schema.org", "@type": "Article", "@id": absoluteUrl(path) + "#article",
      headline: c.title, description: c.description, inLanguage: tr ? "tr-TR" : "en-US",
      url: absoluteUrl(path), mainEntityOfPage: absoluteUrl(path),
      dateModified: modified.toISOString(), datePublished: "2026-12-14",
      author: { "@id": SITE_URL + "/#organization" }, publisher: { "@id": SITE_URL + "/#organization" },
      mentions: { "@id": absoluteUrl(localizedPath("/products/obserian", locale)) + "#software" },
    }, breadcrumbSchema([{ name: tr ? "Ana sayfa" : "Home", path: "/" }, { name: discovery, path: "/insights" }, { name: c.title, path }])]} />
    <header className="bg-[#071A2A] pb-12 pt-28 text-white lg:pb-20 lg:pt-40">
      <div className="site-container grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div>
          <Link href={localizedPath("/insights", locale)} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest hover:underline"><ArrowLeft size={15} aria-hidden />{discovery}</Link>
          <h1 className="site-page-title site-page-title--compact mt-7">{c.title}</h1>
          <p className="site-page-lead mt-6 max-w-xl text-white/85">{c.lead}</p>
          <p className="mt-6 text-sm text-white/75">Ereteam · <time dateTime={modified.toISOString()}>{modified.toLocaleDateString(tr ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</time></p>
        </div>
        <div className="min-w-0">
          <p className="site-kicker">{c.example}</p>
          <table className="mt-3 w-full text-right text-xs tabular-nums min-[370px]:text-sm sm:text-base">
            <caption className="pb-4 text-left text-xl font-semibold">{c.caption}</caption>
            <thead><tr>{c.columns.map(label => <th key={label} scope="col" className="pb-3 font-medium text-white/75 first:text-left">{label}</th>)}</tr></thead>
            <tbody>{sampleOrders.map(({ id, status, value, target }) => (
              <tr className="border-t border-white/20" key={id}>
                <th scope="row" className="py-3 text-left font-mono">{id}</th>
                <td><span lang="en">{status}</span> {value}</td>
                <td>{target ? <>
                  <span lang="en" className={status !== target.status ? "font-bold text-[#cfb4ef] underline underline-offset-4" : ""}>{target.status}</span>{" "}
                  <span className={value !== target.value ? "font-bold text-[#cfb4ef] underline underline-offset-4" : ""}>{target.value}</span>
                </> : <strong className="text-[#cfb4ef]">{c.missing}</strong>}</td>
              </tr>
            ))}</tbody>
          </table>
          <p className="mt-2 text-sm leading-6 text-white/75">{c.difference}</p>
        </div>
      </div>
    </header>
    <div className="site-container grid items-start gap-12 py-14 lg:grid-cols-[minmax(0,760px)_1fr] lg:gap-20 lg:py-20">
      <div>
        <section id="reconciliation" className="scroll-mt-28">
          <h2 className={subheading}>{c.method}</h2>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1">
            {[["oracle-source", c.sourceFile], ["postgresql-target", c.targetFile]].map(([file, label]) =>
              <a key={file} download href={`/examples/obserian/${file}.csv`} className={`${linkStyle} inline-flex min-h-11 items-center gap-2 text-[#604198]`}><Download size={16} aria-hidden />{label}</a>)}
          </div>
          {[c.setup, c.finding, c.boundary].map(text => <p key={text} className="mt-5 leading-8 text-text-body">{text}</p>)}
        </section>
        <section id="monitoring" className="mt-12 scroll-mt-28 border-t border-brand-dark/20 pt-8">
          <h2 className={subheading}>{c.heading}</h2>
          <p className="my-6 leading-8 text-text-body">{c.summary}</p>
          <ol className="divide-y divide-brand-dark/15 border-y border-brand-dark/15">
            {c.tests.map(([name, test, question], index) => <li key={name} className="grid gap-4 py-6 sm:grid-cols-[3rem_1fr]">
              <span aria-hidden className="font-mono text-sm text-[#604198]">0{index + 1}</span>
              <div><h3 className="text-xl font-semibold">{name}</h3><p className="mt-2 leading-7 text-text-body">{test}</p><p className="mt-2 font-medium leading-7">{question}</p></div>
            </li>)}
          </ol>
          <p className="mt-6 leading-8 text-text-body">{c.decision}</p>
        </section>
      </div>
      <aside className="border-t border-brand-dark/20 pt-7 lg:border-l lg:border-t-0 lg:pl-9 lg:pt-0">
        <h2 className="text-2xl font-semibold tracking-tight">{c.product}</h2>
        <p className="mt-4 leading-8 text-text-body">{c.demo}</p>
        <Link href={localizedPath("/products/obserian", locale)} className={`${linkStyle} mt-5 block`}>{c.productLink}</Link>
        <Link href={localizedPath("/contact?product=obserian", locale)} className="site-button mt-6">{c.demoLink}</Link>
        <h2 className="mb-4 mt-10 border-t border-brand-dark/15 pt-6 text-lg font-semibold">{c.related}</h2>
        <ul className="space-y-4">
          <li><Link href={localizedPath("/insights/articles?topic=observability", locale)} className={linkStyle}>{c.articles}</Link></li>
          {[["data-validation", c.validation], ["data-monitoring", c.monitoring], ["lineage-and-incidents", c.lineage]].map(([slug, label]) =>
            <li key={slug}><a className={linkStyle} href={source + "platform/" + slug + "/"}>{label} <ArrowUpRight size={14} className="inline" aria-hidden /></a></li>)}
        </ul>
      </aside>
    </div>
  </article>;
}
