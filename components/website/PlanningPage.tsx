import { localizeTree } from "@/lib/website/localize";
import { localizedPath, type SiteLocale } from "@/lib/website/locales";
import Image from "next/image";
import Link from "next/link";
import JsonLd from "@/components/seo/JsonLd";
import { absoluteUrl, breadcrumbSchema, SITE_URL } from "@/lib/seo";
import { planningPages } from "@/lib/website/planning";
import PlanningWorkedExample from "@/components/website/PlanningWorkedExample";
import { planningExample } from "@/lib/website/planning-examples";
type Page = (typeof planningPages)[number];
export default function PlanningPage({ page, locale = "en" }: {
    page: Page;
} & {
    locale?: SiteLocale;
}) {
    const tr = page.path.startsWith("/tr");
    const published = "published" in page && typeof page.published === "string" ? page.published : page.updated;
    const formatDate = (date: string) => new Intl.DateTimeFormat(tr ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(date));
    const related = [
      { path: "/use-cases/integrated-budget-planning-forecasting-platform", title: tr ? "Bankacılıkta bütçe planlama" : "Budget planning in banking" },
      { path: "/use-cases/hr-analytics-workforce-planning", title: tr ? "Bankacılıkta iş gücü planlama" : "Workforce planning in banking" },
    ];
    return localizeTree(<div lang={tr ? "tr" : "en"}>
    <JsonLd locale={locale} data={[{
                "@context": "https://schema.org", "@type": page.kind === "service" ? "Service" : "Article",
                "@id": `${absoluteUrl(page.path)}#${page.kind}`, name: page.title, headline: page.title,
                description: page.description, url: absoluteUrl(page.path), inLanguage: tr ? "tr-TR" : "en-US",
                ...(page.kind === "service" ? { provider: { "@id": `${SITE_URL}/#organization` }, areaServed: ["Türkiye", "United States", "Europe"] } : { author: { "@id": `${SITE_URL}/#organization` }, publisher: { "@id": `${SITE_URL}/#organization` }, datePublished: published, dateModified: page.updated, mainEntityOfPage: absoluteUrl(page.path) }),
            }, breadcrumbSchema([{ name: tr ? "Ana sayfa" : "Home", path: tr ? "/tr" : "/" }, { name: page.title, path: page.path }])]}/>
    <section className="bg-[#071A2A] pb-14 pt-32 text-white lg:pb-20 lg:pt-40">
      <div className="site-container grid items-end gap-10 lg:grid-cols-[1.4fr_.6fr]">
        <div><p className="site-kicker">{page.kind === "service" ? (tr ? "Finansal planlama" : "Financial planning") : page.kind === "case" ? (tr ? "Uygulama örneği" : "Success story") : (tr ? "Planlama rehberi" : "Planning guide")}</p><h1 className="site-page-title site-page-title--compact mt-5">{page.title}</h1><p className="site-page-lead mt-6 text-white/75">{page.intro}</p><Link href={tr ? "/tr/contact" : "/contact"} className="site-button site-button--light mt-8" data-analytics-event="planning_contact_click">{tr ? "Projenizi konuşalım" : "Discuss your project"}</Link></div>
        <div className="relative hidden aspect-[4/5] overflow-hidden border border-white/20 lg:block"><Image src="/images/editorial/service-finance-v2.png" alt={tr ? "Finansal planlama ve bütçe çalışması" : "Financial planning and budgeting"} fill sizes="30vw" className="object-cover"/></div>
      </div>
    </section>
    <nav aria-label={tr ? "Planlama kaynakları" : "Planning resources"} className="border-b border-[#071A2A]/15 bg-[#f0ece3]"><div className="site-container flex flex-wrap gap-x-7 gap-y-3 py-5 text-sm font-medium text-brand-dark"><Link href={localizedPath("/insights/guides", locale)}>{tr ? "Tüm planlama rehberleri" : "All planning guides"}</Link><Link href={localizedPath("/services/financial-performance-intelligence#budget-planning", locale)}>{tr ? "Bütçe planlama" : "Budget planning"}</Link><Link href={localizedPath("/services/financial-performance-intelligence#ibm-planning-analytics", locale)}>IBM Planning Analytics</Link><Link href={localizedPath("/insights/guides/rolling-forecast", locale)}>Rolling forecast</Link>{planningExample(page.path, locale) && <a href="#worked-example" className="underline underline-offset-4">{tr ? "Temsili örnek ve kontrol listesi" : "Worked example and checklist"}</a>}</div></nav>
    <div className="site-container grid gap-12 py-14 lg:grid-cols-[minmax(0,760px)_1fr] lg:gap-20 lg:py-20">
      <article className="min-w-0">{page.sections.map((section, i) => <section key={section.heading} className="mb-12 border-t border-[#071A2A]/15 pt-7"><p className="text-xs font-semibold tracking-widest text-[#946038]">{String(i + 1).padStart(2, "0")}</p><h2 className="mt-3 text-2xl font-semibold tracking-tight text-brand-dark sm:text-3xl">{section.heading}</h2>{section.paragraphs.map((p) => <p key={p} className="mt-5 text-[16px] leading-8 text-text-body">{p}</p>)}</section>)}
        <PlanningWorkedExample path={page.path} locale={locale} />
        {page.faqs.length > 0 && <section className="border-t border-[#071A2A]/15 pt-8"><h2 className="mb-6 text-3xl font-semibold text-brand-dark">{tr ? "Sık sorulan sorular" : "Frequently asked questions"}</h2>{page.faqs.map((faq) => <details key={faq.question} className="border-b border-[#071A2A]/15 py-5"><summary className="cursor-pointer text-lg font-semibold text-brand-dark">{faq.question}</summary><p className="mt-4 leading-8 text-text-body">{faq.answer}</p></details>)}</section>}
        <section className="mt-12 border-t border-[#071A2A]/15 pt-7"><h2 className="text-xl font-semibold text-brand-dark">{tr ? "Kaynaklar" : "Sources"}</h2><ul className="mt-4 space-y-3">{page.sources.map((s) => <li key={s.url}><a href={s.url} className="text-sm text-[#80502e] underline underline-offset-4" {...(s.url.startsWith("https:") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{s.label}</a></li>)}</ul><p className="mt-5 text-xs text-text-muted">{tr ? "Yayın: " : "Published: "}<time dateTime={published}>{formatDate(published)}</time>{tr ? " · Güncelleme: " : " · Updated: "}<time dateTime={page.updated}>{formatDate(page.updated)}</time> · Ereteam</p></section>
      </article>
      <aside className="border-t border-[#071A2A]/15 pt-7 lg:border-l lg:border-t-0 lg:pl-8"><h2 className="text-xs font-bold uppercase tracking-widest text-[#946038]">{tr ? "İlgili çözümler ve uygulamalar" : "Related services"}</h2><ul className="mt-5 space-y-5">{related.map((p) => <li key={p.path}><Link href={localizedPath(p.path, locale)} className="text-sm leading-6 text-brand-dark underline underline-offset-4">{p.title}</Link></li>)}</ul><h2 className="mt-10 text-xs font-bold uppercase tracking-widest text-[#946038]">{tr ? "Planlama Rehberleri" : "Planning Guides"}</h2><ul className="mt-5 space-y-4">{planningPages.filter((p) => p.kind === "article" && p.path !== page.path && p.path.startsWith("/tr/") === tr).map((p) => <li key={p.path}><Link href={p.path} className="text-sm leading-6 text-brand-dark">{p.title}</Link></li>)}</ul><Link href={tr ? "/tr/services/financial-performance-intelligence" : "/services/financial-performance-intelligence"} className="mt-8 block text-sm text-brand-dark underline">{tr ? "Tüm finansal planlama hizmetleri" : "All financial planning services"}</Link></aside>
    </div>
  </div>, locale);
}
