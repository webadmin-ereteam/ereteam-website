import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { ObserianFlow } from "@/components/website/ObserianFlow";
import BuyerGuide from "@/components/website/BuyerGuide";
import { productContactPath } from "@/lib/website/contact-intent";
import { localizedPath, QUALITY_GUIDE, type SiteLocale } from "@/lib/website/locales";
import { createPageMetadata } from "@/lib/seo";
import { obserian } from "@/lib/website/obserian";
import styles from "./obserian.module.css";

export const dynamic = "force-static";
export const metadata = createPageMetadata({
  title: obserian.en.title,
  description: obserian.en.description,
  path: "/products/obserian",
  image: "/images/editorial/product-obserian-v2.png",
  keywords: ["data observability", "data quality platform", "enterprise data governance", "data lineage", "Obserian"],
});

const content = {
  tr: {
    title: "Veri kalitesi ve", focus: "veri gözlemlenebilirliği",
    guide: "Veri mutabakatı örneği",
    example: "Örnek veri akışı",
    issue: "Eksik bir sipariş tutarı, satış raporundaki toplamı etkileyebilir.",
    question: "Satış toplamı beklenenden düşükse nereden başlamalı?",
    checks: [
      ["Kaynak", "Eksik tutar", "Sipariş kaydındaki tutar alanının boş olup olmadığını kontrol edin."],
      ["Veri ambarı", "Aktarım", "Aynı siparişi kaynak sistemde ve veri ambarında karşılaştırın."],
      ["Rapor", "Etki", "İlgili alanı kullanan raporları belirleyin. Satış toplamının nasıl hesaplandığını inceleyin."],
    ],
    heading: "Obserian ile hangi kontrolleri yapabilirsiniz?",
    deployment: "Obserian nerede çalışır?",
    hosting: "Obserian’ı kurum içinde, internete kapalı bir ağda veya bulut ortamında çalıştırabilirsiniz. Kurulum öncesinde veri kaynaklarını, erişim izinlerini ve ağ gereksinimlerini birlikte değerlendirelim.",
    details: "Kurulum seçeneklerini inceleyin", lineage: "Veri soy ağacını inceleyin",
    invitation: "Kendi raporlarınızdan birini ele alalım",
    demo: "Demo isteyin", website: "Ürün sitesi", capabilities: "Platform özellikleri",
  },
  en: {
    title: "Data quality and", focus: "data observability",
    guide: "Data reconciliation example",
    example: "Example data flow",
    issue: "A missing order amount can change the total in a sales report.",
    question: "Where do you start if reported sales look too low?",
    checks: [
      ["Source", "Missing amount", "Check whether the amount field is empty in the original order."],
      ["Warehouse", "Data transfer", "Compare the same order in the source system and the data warehouse."],
      ["Report", "Impact", "Identify reports that use the field and check how the sales total is calculated."],
    ],
    heading: "What can you check with Obserian?",
    deployment: "Where can you run Obserian?",
    hosting: "Run Obserian on premises, in an air-gapped network or in the cloud. We can review your data sources, access permissions and network requirements with you before deployment.",
    details: "Explore deployment options", lineage: "Explore data lineage",
    invitation: "Let’s walk through one of your reports",
    demo: "Request a demo", website: "Product website", capabilities: "Platform capabilities",
  },
};

export default function ObserianPage({ locale = "en" }: {locale?: SiteLocale}) {
  const c = content[locale];
  const tr = locale === "tr";
  const { url, features, intro } = obserian[locale];
  const contact = localizedPath(productContactPath("Obserian"), locale);
  return (
    <div className="detail-page">
      <section className="detail-hero relative overflow-hidden bg-[#071A2A] pb-12 pt-24 text-white lg:pb-20 lg:pt-32">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_100%_85%,#322e52,transparent_70%)]" />
        <div className="site-container relative">
          <Link href={localizedPath("/products", locale)} className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-white/80 hover:underline">
            <ArrowLeft size={14} aria-hidden />{tr ? "Ürünler" : "Products"}
          </Link>
          <div className="mt-7 grid items-center gap-9 lg:mt-14 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
            <div>
              <Image src="/logos/products/obserian.svg" alt="Obserian" width={213} height={52} priority className="h-auto w-44 brightness-0 invert lg:w-56" />
              <h1 className="mt-7 text-[clamp(1.6rem,8.5vw,3.5rem)] font-semibold leading-[1.06] tracking-[-0.045em] lg:text-[clamp(2.5rem,4.2vw,3.75rem)]">
                {c.title}{" "}<br /><em className="not-italic text-[#cfb4ef]">{c.focus}</em>
              </h1>
              <p className="mt-5 max-w-xl leading-relaxed text-white/85 sm:text-lg">{intro}</p>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 lg:mt-9">
                <Link href={contact} className={`site-button ${styles.demo}`}>{c.demo}<ArrowRight size={16} aria-hidden /></Link>
                <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 py-3 text-sm font-medium underline underline-offset-4">{c.website} <ArrowUpRight size={15} aria-hidden /></a>
              </div>
            </div>
            <figure className="border-t border-white/25 pt-6 lg:border-l lg:border-t-0 lg:py-12 lg:pl-12">
              <figcaption>
                <span className="text-[11px] font-bold uppercase tracking-[.16em] text-[#cfb4ef]">{c.example}</span>
                <strong className="mt-3 block max-w-md text-balance text-[1.375rem] font-semibold leading-tight tracking-tight lg:text-3xl">{c.issue}</strong>
              </figcaption>
              <ObserianFlow locale={locale} />
            </figure>
          </div>
        </div>
      </section>
      <nav aria-label={tr ? "Obserian sayfa bölümleri" : "Obserian page sections"} className="border-b border-brand-dark/15 bg-[#f3f0e8]">
        <div className="site-container flex flex-wrap gap-x-8 gap-y-4 py-6 text-sm font-semibold underline underline-offset-4">
          <a href="#data-observability">{tr ? "Veri gözlemlenebilirliği nedir?" : "What is data observability?"}</a>
          <a href="#obserian-capabilities">{c.capabilities}</a>
          <Link href={localizedPath(QUALITY_GUIDE, locale)}>{c.guide}</Link>
          <a href="#obserian-deployment">{tr ? "Kurulum seçenekleri" : "Deployment options"}</a>
        </div>
      </nav>
      <section id="example-data-flow" className="scroll-mt-28">
        <div className="site-container">
          <p className="site-kicker">{c.example}</p>
          <h2 className="mb-9 mt-5 max-w-4xl text-balance">{c.question}</h2>
          {c.checks.map(([stage, label, action]) => (
            <div key={stage} className="product-sample-row border-t border-brand-dark/20 py-3">
              <div className="bg-brand-dark px-4 py-3 font-medium text-white">{stage}</div>
              <div className="bg-[#e8dff1] px-3 py-3 font-medium">{label}</div>
              <div className="px-4 py-3 leading-relaxed">{action}</div>
            </div>
          ))}
          <a href={url + "platform/lineage-and-incidents/"} className="mt-6 inline-flex items-center gap-2 font-medium underline underline-offset-4">{c.lineage} <ArrowUpRight size={16} aria-hidden /></a>
        </div>
      </section>
      <section id="obserian-capabilities" className="scroll-mt-28">
        <div className="site-container grid gap-9 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <p className="site-kicker">{c.capabilities}</p>
            <h2 className="mt-5">{c.heading}</h2>
            <Link href={localizedPath(QUALITY_GUIDE, locale)} className="mt-7 inline-flex items-center gap-2 font-medium underline underline-offset-4">
              {tr ? "Oracle ve PostgreSQL örneğini inceleyin" : "Try the Oracle and PostgreSQL example"} <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <div className="divide-y divide-brand-dark/20 border-y border-brand-dark/20">
            {features.map(([name, description]) => (
              <article key={name} className="py-6">
                <h3 className="font-semibold">{name}</h3>
                <p className="mt-2 leading-7 text-text-body">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section id="obserian-deployment" className="scroll-mt-28">
        <div className="site-container grid gap-7 lg:grid-cols-[.8fr_1.2fr]">
          <h2>{c.deployment}</h2>
          <div>
            <p className="leading-7">{c.hosting}</p>
            <a href={url + "deployment/"} className="mt-5 inline-flex items-center gap-2 font-medium underline underline-offset-4">{c.details} <ArrowUpRight size={16} aria-hidden /></a>
          </div>
        </div>
      </section>
      <BuyerGuide topic="obserian" locale={locale} />
      <section className="detail-section--dark text-white">
        <div className="site-container flex flex-wrap items-center justify-between gap-7">
          <h2 className="max-w-3xl">{c.invitation}</h2>
          <Link href={contact} className={`site-button ${styles.demo}`}>{c.demo}<ArrowRight size={16} aria-hidden /></Link>
        </div>
      </section>
    </div>
  );
}
