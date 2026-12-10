"use client";
import Link from "next/link";
import { planningPages } from "@/lib/website/planning";
import type { SiteLocale } from "@/lib/website/locales";

export default function FinancePlanningDetails({ locale = "en" }: { locale?: SiteLocale }) {
  const tr = locale === "tr";
  const paths = tr ? ["/tr/cozumler/ibm-planning-analytics", "/tr/cozumler/butce-planlama"] : ["/services/ibm-planning-analytics", "/services/budget-planning"];
  const pages = paths.map((path) => planningPages.find((page) => page.path === path)!);
  return <section className="border-y border-[#071A2A]/15 bg-[#f3f0e8] py-16 lg:py-24">
    <div className="site-container">
      <p className="site-kicker">{tr ? "Finansal performans · Uygulama kapsamı" : "Financial performance · Implementation scope"}</p>
      <h2 className="site-display mt-5 max-w-4xl text-4xl text-brand-dark sm:text-5xl">{tr ? "Tek bir planlama yaklaşımı. Birbirine bağlı modeller." : "One planning approach. Connected models."}</h2>
      <div className="mt-12 grid gap-12 lg:grid-cols-2 lg:gap-16">
        {pages.map((page, index) => <article id={index === 0 ? "ibm-planning-analytics" : "budget-planning"} key={page.path} className="scroll-mt-28 border-t border-[#071A2A]/25 pt-7">
          <p className="font-mono text-xs text-[#946038]">0{index + 1}</p>
          <h3 className="mt-4 text-3xl font-semibold tracking-tight text-brand-dark">{index === 0 ? "IBM Planning Analytics & TM1" : tr ? "Kurumsal bütçe planlama" : "Enterprise budget planning"}</h3>
          <p className="mt-5 text-base leading-8 text-text-muted">{page.intro}</p>
          <div className="mt-7 border-t border-[#071A2A]/15">{page.sections.map((section) => <details key={section.heading} className="border-b border-[#071A2A]/15 py-5"><summary className="cursor-pointer pr-6 text-base font-semibold leading-6 text-brand-dark">{section.heading}</summary><div className="mt-4 space-y-4 text-sm leading-7 text-text-muted">{section.paragraphs.map((p) => <p key={p}>{p}</p>)}</div></details>)}</div>
          <div className="mt-8 space-y-3">{page.sources.filter((source) => source.url.startsWith("https:")).map((source) => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="block text-xs leading-6 text-[#80502e] underline underline-offset-4">{source.label}</a>)}</div>
        </article>)}
      </div>
      <div className="mt-16 border-t border-[#071A2A]/20 pt-8">
        <h2 className="text-2xl font-semibold text-brand-dark">{tr ? "Sık sorulan sorular" : "Frequently asked questions"}</h2>
        <div className="mt-5 grid gap-x-14 lg:grid-cols-2">{pages.flatMap((page) => page.faqs).map((faq) => <details key={faq.question} className="border-b border-[#071A2A]/15 py-5"><summary className="cursor-pointer text-base font-semibold leading-6 text-brand-dark">{faq.question}</summary><p className="mt-4 text-sm leading-7 text-text-muted">{faq.answer}</p></details>)}</div>
      </div>
      <div className="mt-10 flex flex-wrap items-center gap-6">
        <Link href={tr ? "/tr/rehberler" : "/insights/articles?topic=planning"} className="text-sm font-semibold text-brand-dark underline underline-offset-4">{tr ? "Planlama rehberlerini inceleyin" : "Explore planning articles"}</Link>
        <Link href={tr ? "/tr/contact" : "/contact"} className="site-button" data-analytics-event="planning_contact_click">{tr ? "Projenizi konuşalım" : "Discuss your project"}</Link>
      </div>
    </div>
  </section>;
}
