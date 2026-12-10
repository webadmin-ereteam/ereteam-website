import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { planningPages } from "@/lib/website/planning";
import { localizedPath, type SiteLocale } from "@/lib/website/locales";

export default function PlanningGuides({ locale = "en" }: { locale?: SiteLocale }) {
  const tr = locale === "tr";
  const guides = planningPages.filter((page) => page.kind === "article" && page.path.startsWith("/tr/") === tr);
  return <div lang={locale}>
    <section className="site-overview-hero bg-[#071A2A] text-white"><div className="site-container">
      <p className="site-kicker">{tr ? "Keşfet · Finansal planlama" : "Discover · Financial planning"}</p>
      <h1 className="site-page-title mt-6 max-w-4xl">{tr ? "Planlama kararları için uygulama rehberleri." : "Practical guides for better planning decisions."}</h1>
      <p className="site-page-lead mt-7 max-w-2xl text-white/70">{tr ? "Bütçe, rolling forecast, personel ve nakit akışı süreçlerini veri ve uygulama ihtiyaçlarıyla birlikte değerlendirin." : "Explore budgets, rolling forecasts, workforce and cash flow planning alongside the data and implementation decisions behind them."}</p>
    </div></section>
    <section className="bg-[#f9f7f2] py-16 lg:py-24"><div className="site-container">
      <div className="grid border-l border-t border-[#071A2A]/15 md:grid-cols-2">{guides.map((page, i) => <Link key={page.path} href={page.path} className="group border-b border-r border-[#071A2A]/15 bg-white p-8 transition-colors hover:bg-[#f0ece3] focus-visible:outline-2 focus-visible:outline-offset-[-4px] lg:p-10">
        <p className="font-mono text-xs text-[#946038]">{String(i + 1).padStart(2, "0")} · {tr ? "PLANLAMA REHBERİ" : "PLANNING GUIDE"}</p>
        <h2 className="mt-7 text-3xl font-semibold tracking-tight text-brand-dark">{page.title}</h2><p className="mt-5 text-sm leading-7 text-text-muted">{page.description}</p>
        <span className="mt-8 inline-flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-brand-dark">{tr ? "Rehberi okuyun" : "Read the guide"} <ArrowUpRight size={16} /></span>
      </Link>)}</div>
      <Link href={localizedPath("/services/financial-performance-intelligence", locale)} className="site-button mt-10">{tr ? "Finansal performans hizmetlerimiz" : "Our financial performance services"}</Link>
    </div></section>
  </div>;
}
