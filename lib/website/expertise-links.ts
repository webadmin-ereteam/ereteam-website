import { QUALITY_GUIDE } from "./locales";
import { financeArticle } from "./planning";
import { caseSolutionArea } from "./case-solution-areas";

export type ArticleTopic = "finance" | "observability" | "master-data" | "maturity" | "marketing" | "data-ai";

/** Match the article's stated subject, not incidental words in its body. */
export function articleTopic(title: string): ArticleTopic {
  if (/\b(mdm|master data|golden record|record matching)\b|ana veri/i.test(title)) return "master-data";
  if (/\b(maturity|ai readiness|analytics capability)\b|olgunluk/i.test(title)) return "maturity";
  if (/\b(observability|data quality|data governance|data lineage|data reliability|data reconciliation|data freshness)\b|veri kalitesi|gözlemlenebilirlik/i.test(title)) return "observability";
  if (financeArticle(title)) return "finance";
  if (/\b(marketing|campaign|customer analytics|customer lifetime|churn|promotion)\b|pazarlama/i.test(title)) return "marketing";
  return "data-ai";
}

export function articleExpertiseLinks(topic: ArticleTopic) {
  switch (topic) {
    case "finance": return [
      { href: "/services/financial-performance-intelligence#ibm-planning-analytics", label: "IBM Planning Analytics & TM1 consulting" },
      { href: "/services/financial-performance-intelligence#budget-planning", label: "Budget planning and forecasting" },
      { href: "/insights/guides", label: "Planning Guides" },
      { href: "https://www.ibm.com/products/planning-analytics", label: "IBM Planning Analytics: official product information" },
    ];
    case "observability": return [
      { href: "/products/obserian#data-observability", label: "Data quality and data observability with Obserian" },
      { href: QUALITY_GUIDE, label: "How to test data quality tools with sample orders" },
      { href: "/services/data-cloud-ai", label: "Data engineering and governance consulting" },
      { href: "https://www.obserian.com/", label: "Obserian: official platform information" },
    ];
    case "master-data": return [
      { href: "/products/pharmeta", label: "Product and customer data matching with Pharmeta" },
      { href: "/services/data-cloud-ai", label: "Enterprise data integration and governance" },
    ];
    case "maturity": return [
      { href: "/products/maturytics", label: "Data and analytics maturity assessment with Maturytics" },
      { href: "/services/data-cloud-ai", label: "Data, cloud and AI consulting" },
    ];
    case "marketing": return [
      { href: "/services/marketing-intelligence", label: "Marketing intelligence and customer analytics" },
      { href: "/use-cases", label: "Published enterprise implementations" },
    ];
    default: return [
      { href: "/services/data-cloud-ai", label: "Data, cloud and AI consulting" },
      { href: "/use-cases", label: "Published enterprise implementations" },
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
