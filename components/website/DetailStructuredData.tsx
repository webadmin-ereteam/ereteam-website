import { obserian } from "@/lib/website/obserian";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema, serviceSchema, softwareSchema } from "@/lib/seo";
import type { SiteLocale } from "@/lib/website/locales";

const details: Record<string, { kind: "service" | "product"; name: string; trName: string; description: string; trDescription: string }> = {
  "/services/data-cloud-ai": { kind: "service", name: "Data, Cloud and AI Consulting", trName: "Veri, Bulut ve Yapay Zekâ Danışmanlığı", description: "Enterprise data, cloud and artificial intelligence consulting.", trDescription: "Veri mühendisliği, veri yönetişimi, bulut platformları ve yapay zekâ uygulamaları için kurumsal danışmanlık." },
  "/services/financial-performance-intelligence": { kind: "service", name: "IBM Planning Analytics and Budget Planning Consulting", trName: "IBM Planning Analytics ve Bütçe Planlama Danışmanlığı", description: "IBM Planning Analytics and TM1 consulting for enterprise budgeting, rolling forecasts, workforce planning and financial consolidation.", trDescription: "IBM Planning Analytics ve TM1 ile kurumsal bütçe planlama, rolling forecast, personel bütçesi ve finansal konsolidasyon danışmanlığı." },
  "/services/marketing-intelligence": { kind: "service", name: "Marketing Intelligence Consulting", trName: "Pazarlama Analitiği Danışmanlığı", description: "Enterprise marketing technology and customer intelligence consulting.", trDescription: "Müşteri analitiği, kampanya yönetimi ve pazarlama performansını birleştiren kurumsal çözümler." },
  "/products/obserian": { kind: "product", name: "Obserian", trName: "Obserian", description: obserian.en.intro, trDescription: obserian.tr.intro },
  "/products/pharmeta": { kind: "product", name: "Pharmeta", trName: "Pharmeta", description: "An AI-powered product and customer data platform for matching inconsistent records and creating governed golden records across systems.", trDescription: "Ürün ve müşteri verilerini eşleştirme, standartlaştırma ve ortak kayıtlarda birleştirme platformu." },
  "/products/maturytics": { kind: "product", name: "Maturytics", trName: "Maturytics", description: "Assess enterprise data and analytics maturity, identify capability gaps and generate a prioritized transformation roadmap.", trDescription: "Kurumun veri ve analitik olgunluğunu değerlendiren ve öncelikli gelişim yol haritası oluşturan platform." },
};

export default function DetailStructuredData({ path, locale = "en" }: { path: string; locale?: SiteLocale }) {
  const detail = details[path];
  if (!detail) return null;
  const name = locale === "tr" ? detail.trName : detail.name;
  const description = locale === "tr" ? detail.trDescription : detail.description;
  const schema = detail.kind === "product"
    ? softwareSchema({ name, description, path, applicationCategory: "BusinessApplication" })
    : serviceSchema({ name, description, path, serviceType: name });
  if (path === "/products/obserian") {
    const product = obserian[locale];
    Object.assign(schema, {
      sameAs: product.url,
      featureList: product.features.map(([name]) => name),
      inLanguage: locale === "tr" ? "tr-TR" : "en-US",
    });
  }
  return <JsonLd locale={locale} data={[schema, breadcrumbSchema([{ name: "Home", path: "/" }, { name: detail.kind === "product" ? "Products" : "Services", path: detail.kind === "product" ? "/products" : "/services" }, { name, path }])]} />;
}
