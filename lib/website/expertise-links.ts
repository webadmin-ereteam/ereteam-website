import { QUALITY_GUIDE } from "./locales";
import { financeArticle } from "./planning";
import { caseSolutionArea } from "./case-solution-areas";

export type ArticleTopic = "finance" | "observability" | "master-data" | "maturity" | "marketing" | "data-ai";

/** Match the article's stated subject, not incidental words in its body. */
export function articleTopic(title: string): ArticleTopic {
  if (/\b(mdm|master data|golden record|record matching)\b|ana veri|altın kayıt/i.test(title)) return "master-data";
  if (/\b(maturity|ai readiness|analytics capability)\b|olgunluk/i.test(title)) return "maturity";
  if (/\b(observability|data quality|data governance|data lineage|data reliability|data reconciliation|data freshness)\b|veri (kalitesi|yönetişimi|mutabakatı|soy ağacı)|gözlemlenebilirli/i.test(title)) return "observability";
  if (financeArticle(title)) return "finance";
  if (/\b(marketing|campaign|customer analytics|customer lifetime|churn|promotion)\b|pazarlama/i.test(title)) return "marketing";
  return "data-ai";
}

export function articleExpertiseLinks(topic: ArticleTopic, language: "tr" | "en" = "en") {
  switch (topic) {
    case "finance": return [
      { href: "/services/financial-performance-intelligence#ibm-planning-analytics", label: language === "tr" ? "IBM Planning Analytics ve TM1 danışmanlığı" : "IBM Planning Analytics & TM1 consulting" },
      { href: "/services/financial-performance-intelligence#budget-planning", label: language === "tr" ? "Bütçe planlama ve tahmin" : "Budget planning and forecasting" },
      { href: "/insights/guides", label: language === "tr" ? "Planlama rehberleri" : "Planning Guides" },
      { href: "https://www.ibm.com/products/planning-analytics", label: language === "tr" ? "IBM Planning Analytics ürün bilgileri" : "IBM Planning Analytics: official product information" },
    ];
    case "observability": return [
      { href: "/products/obserian#data-observability", label: language === "tr" ? "Obserian ile veri kalitesi ve gözlemlenebilirlik" : "Data quality and data observability with Obserian" },
      { href: QUALITY_GUIDE, label: language === "tr" ? "Örnek siparişlerle veri kalitesi testi" : "How to test data quality tools with sample orders" },
      { href: "/services/data-cloud-ai", label: language === "tr" ? "Veri mühendisliği ve yönetişim danışmanlığı" : "Data engineering and governance consulting" },
      { href: "https://www.obserian.com/", label: language === "tr" ? "Obserian platformu" : "Obserian: official platform information" },
    ];
    case "master-data": return [
      { href: "/products/pharmeta", label: language === "tr" ? "Pharmeta ile ürün ve müşteri verisi eşleştirme" : "Product and customer data matching with Pharmeta" },
      { href: "/services/data-cloud-ai", label: language === "tr" ? "Kurumsal veri entegrasyonu ve yönetişim" : "Enterprise data integration and governance" },
    ];
    case "maturity": return [
      { href: "/products/maturytics", label: language === "tr" ? "Veri ve analitik olgunluk değerlendirmesi" : "Data and analytics maturity assessment with Maturytics" },
      { href: "/services/data-cloud-ai", label: language === "tr" ? "Veri, bulut ve yapay zekâ danışmanlığı" : "Data, cloud and AI consulting" },
    ];
    case "marketing": return [
      { href: "/services/marketing-intelligence", label: language === "tr" ? "Pazarlama analitiği danışmanlığı" : "Marketing intelligence and customer analytics" },
      { href: "/use-cases", label: language === "tr" ? "Başarı hikâyeleri" : "Published enterprise implementations" },
    ];
    default: return [
      { href: "/services/data-cloud-ai", label: language === "tr" ? "Veri, bulut ve yapay zekâ danışmanlığı" : "Data, cloud and AI consulting" },
      { href: "/use-cases", label: language === "tr" ? "Başarı hikâyeleri" : "Published enterprise implementations" },
    ];
  }
}

export function caseExpertiseLinks(story: { slug?: string; projectKey?: string; project: string }) {
  switch (caseSolutionArea(story)) {
    case "finance": return [
      { href: "/services/financial-performance-intelligence", label: "Financial planning and reporting consulting" },
      { href: "/services/financial-performance-intelligence#budget-planning", label: "Budget planning" },
    ];
    case "marketing": return [{ href: "/services/marketing-intelligence", label: "Marketing intelligence consulting" }];
    case "data-ai": return [{ href: "/services/data-cloud-ai", label: "Data, cloud and AI" }];
    default: return [{ href: "/services", label: "Explore our services" }];
  }
}
