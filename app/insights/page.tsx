import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema, createPageMetadata } from "@/lib/seo";
import { localizedPath, QUALITY_GUIDE, type SiteLocale } from "@/lib/website/locales";
export const dynamic = "force-static";
export const metadata = createPageMetadata({ title: "Discover Ereteam", description: "Explore enterprise data and analytics articles, planning guides, success stories and the latest from Ereteam.", path: "/insights" });
const resources = [
  { path: "/insights/articles", en: ["Articles", "Perspectives on enterprise data, cloud, AI and financial performance. Articles remain in their original English."], tr: ["Makaleler", "Kurumsal veri, bulut, yapay zekâ ve finansal performans üzerine yazılar. Makaleler özgün İngilizce içerikleriyle yayımlanır."] },
  { path: QUALITY_GUIDE, en: ["Data Quality & Observability", "Test data quality tools with six sample orders. Explore data reconciliation and monitoring with Obserian."], tr: ["Veri Kalitesi ve Gözlemlenebilirlik", "Altı örnek siparişle veri kalitesi araçlarını test edin. Obserian ile veri mutabakatını ve izleme adımlarını inceleyin."] },
  { path: "/insights/guides", en: ["Planning Guides", "Practical guidance for budgeting, rolling forecasts, scenarios, workforce and cash flow planning."], tr: ["Planlama Rehberleri", "Bütçe, rolling forecast, senaryo, personel ve nakit akışı planlaması için uygulamaya yönelik rehberler."] },
  { path: "/use-cases", en: ["Success stories", "Implementation scopes and published outcomes from enterprise projects across industries."], tr: ["Başarı hikâyeleri", "Farklı sektörlerde yürüttüğümüz kurumsal projelerin kapsamı ve elde edilen sonuçlar."] },
  { path: "/social-media", en: ["Ereteam on LinkedIn", "Project updates, product thinking and the people behind our work."], tr: ["LinkedIn’de Ereteam", "Projelerimizden, ürünlerimizden ve ekibimizden güncel paylaşımlar."] },
];
export default function Discover({ locale = "en" }: { locale?: SiteLocale } = {}) {
  const tr = locale === "tr";
  return <div lang={locale}>
    <JsonLd locale={locale} data={breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Discover", path: "/insights" }])} />
    <section className="site-overview-hero bg-[#071A2A] text-white"><div className="site-container"><p className="site-kicker">{tr ? "Keşfet" : "Discover"}</p><h1 className="site-page-title mt-6 max-w-4xl">{tr ? "Yazılarımızı ve çalışmalarımızı keşfedin." : "Explore our ideas and project work."}</h1><p className="site-page-lead mt-7 max-w-2xl text-white/70">{tr ? "Yazılarımızı, planlama rehberlerimizi ve farklı sektörlerdeki proje örneklerini inceleyin." : "Explore our articles, planning guides and examples of enterprise work across industries."}</p></div></section>
    <section className="bg-[#f9f7f2] py-16 lg:py-24"><div className="site-container grid border-l border-t border-[#071A2A]/15 md:grid-cols-2">{resources.map((resource, index) => <Link key={resource.path} href={localizedPath(resource.path, locale)} className="group md:last:col-span-2 border-b border-r border-[#071A2A]/15 bg-white p-8 transition-colors hover:bg-[#f0ece3] focus-visible:outline-2 focus-visible:outline-offset-[-4px] lg:p-12"><div className="flex justify-between text-[#946038]"><span className="font-mono text-xs">{String(index + 1).padStart(2, "0")}</span><ArrowUpRight size={22} className="transition-transform group-hover:-translate-y-1 group-hover:translate-x-1 motion-reduce:transform-none" /></div><h2 className="mt-8 text-3xl font-semibold tracking-tight text-brand-dark">{resource[locale][0]}</h2><p className="mt-5 max-w-xl text-base leading-8 text-text-muted">{resource[locale][1]}</p></Link>)}</div></section>
  </div>;
}
