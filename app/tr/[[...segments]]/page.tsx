import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PlanningPage from "@/components/website/PlanningPage";
import JsonLd from "@/components/seo/JsonLd";
import { createPageMetadata, absoluteUrl, SITE_URL } from "@/lib/seo";
import { planningPage, planningPages } from "@/lib/website/planning";

type Props = { params: Promise<{ segments?: string[] }> };
export function generateStaticParams() { return [{ segments: [] }, ...planningPages.filter((p) => p.path.startsWith("/tr/")).map((p) => ({ segments: p.path.slice(4).split("/") }))]; }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { segments = [] } = await params; const path = `/tr${segments.length ? `/${segments.join("/")}` : ""}`;
  const page = planningPage(path);
  if (segments.length && !page) return {};
  const english = page?.english || (path === "/tr" ? "/" : undefined);
  return createPageMetadata({ title: page?.title || "Kurumsal Bütçe Planlama, Veri ve Analitik Danışmanlığı", description: page?.description || "Ereteam ile kurumsal bütçe planlama, IBM Planning Analytics, TM1, veri ve analitik projelerini keşfedin.", path, locale: "tr_TR", languages: english ? { "tr-TR": path, "en": english, "x-default": english } : undefined });
}
export default async function TurkishPage({ params }: Props) {
  const { segments = [] } = await params;
  if (segments.length) { const page = planningPage(`/tr/${segments.join("/")}`); if (!page) notFound(); return <PlanningPage page={page} />; }
  return <div lang="tr"><JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", name: "Ereteam Türkiye", url: absoluteUrl("/tr"), inLanguage: "tr-TR", isPartOf: { "@id": `${SITE_URL}/#website` } }} />
    <section className="bg-[#071A2A] pb-20 pt-36 text-white lg:pb-28 lg:pt-44"><div className="site-container"><p className="site-kicker">Ereteam · Türkiye</p><h1 className="site-page-title mt-5 max-w-5xl">Daha bağlantılı bütçeler.<br />Daha açık kararlar.</h1><p className="site-page-lead mt-7 max-w-3xl text-white/75">Kurumsal bütçe, tahmin ve finansal planlama süreçlerini veriyle birleştiriyoruz. IBM Planning Analytics ve TM1 modellerinden veri entegrasyonuna, finans ekibinizin çalışma biçimine uygun çözümler geliştiriyoruz.</p><Link href="/tr/cozumler/butce-planlama" className="site-button site-button--light mt-8">Bütçe planlama çözümlerini inceleyin</Link><Link href="/" hrefLang="en" className="ml-6 inline-block py-5 text-sm underline">English</Link></div></section>
    <section className="site-container py-16 lg:py-24"><h2 className="site-display text-4xl text-brand-dark">Finansal planlama için ortak bir çerçeve.</h2><div className="mt-10 grid border-l border-t border-[#071A2A]/15 md:grid-cols-2">{planningPages.filter((p) => p.kind === "service" && p.path.startsWith("/tr")).map((p) => <Link key={p.path} href={p.path} className="border-b border-r border-[#071A2A]/15 bg-white p-8 transition-colors hover:bg-[#f0ece3]"><h3 className="text-2xl font-semibold text-brand-dark">{p.title}</h3><p className="mt-4 leading-7 text-text-muted">{p.description}</p><span className="mt-6 block text-sm font-semibold text-[#80502e]">Çözümü inceleyin →</span></Link>)}</div></section>
    <section className="bg-white py-16"><div className="site-container"><h2 className="text-3xl font-semibold text-brand-dark">Rehberler ve uygulama örnekleri</h2><div className="mt-8 grid gap-x-10 md:grid-cols-2">{planningPages.filter((p) => p.kind !== "service").map((p) => <Link key={p.path} href={p.path} className="border-t border-[#071A2A]/15 py-6"><h3 className="text-xl font-semibold text-brand-dark">{p.title}</h3><p className="mt-3 text-sm leading-7 text-text-muted">{p.description}</p></Link>)}</div></div></section>
    <section className="site-container py-16"><h2 className="text-3xl font-semibold text-brand-dark">Veri ve analitik uzmanlığımız</h2><p className="mt-5 max-w-3xl leading-8 text-text-muted">Finansal planlamanın yanında veri platformları, bulut, yapay zekâ ve pazarlama analitiği projelerinde çalışıyoruz. Türkiye operasyonlarımız ve ABD merkezimizle kurumsal ekiplerin veri ihtiyaçlarını birlikte değerlendiriyoruz.</p><div className="mt-6 flex flex-wrap gap-6 text-sm underline"><Link href="/services/data-cloud-ai">Veri, bulut ve yapay zekâ (English)</Link><Link href="/services/marketing-intelligence">Pazarlama analitiği (English)</Link><Link href="/about/company">Ereteam hakkında (English)</Link></div><Link href="/contact" className="site-button mt-8">Bizimle iletişime geçin</Link></section>
  </div>;
}
